import { defaultCatalog, type Home, type Room } from "@shp/engine";
import { setOwnedProduct } from "./owned";
import { uniqueId } from "./wizard";

/** Everything here runs in the browser on text the person picked. Nothing is sent anywhere. */

export interface Found {
  needId: string;
  label: string;
  count: number;
}
export interface ImportedRoom {
  name: string;
  found: Found[];
}
export interface OwnedFound {
  productId: string;
  name: string;
  quantity: number;
}
export type HaImport = { ok: true; rooms: ImportedRoom[]; unmatched: string[]; owned: OwnedFound[] } | { ok: false; message: string };

const LABEL: Record<string, string> = {
  "ceiling-light-onoff": "Ceiling light on/off",
  "lamp-control": "Control a lamp or appliance",
  "door-window-open": "Know if a door/window is open",
  "motion-detection": "Detect motion",
  thermostat: "Smart thermostat",
  "door-lock": "Smart door lock",
  "indoor-camera": "Watch a room (indoor camera)",
  "leak-detection": "Detect water leaks",
  "smoke-co-alarm": "Smoke and CO alerts",
  "smart-blinds": "Motorize blinds or curtains",
  "garage-door": "Open and close the garage door",
  "ceiling-fan": "Control a ceiling fan",
};

const BY_DOMAIN: Record<string, string> = {
  light: "ceiling-light-onoff",
  switch: "lamp-control",
  lock: "door-lock",
  climate: "thermostat",
  camera: "indoor-camera",
  cover: "smart-blinds",
  fan: "ceiling-fan",
};
const BY_SENSOR_CLASS: Record<string, string> = {
  door: "door-window-open",
  window: "door-window-open",
  opening: "door-window-open",
  garage_door: "door-window-open",
  motion: "motion-detection",
  occupancy: "motion-detection",
  moisture: "leak-detection",
  smoke: "smoke-co-alarm",
  carbon_monoxide: "smoke-co-alarm",
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** A list from a plain export ({ areas: [...] }) or from a .storage file ({ data: { areas: [...] } }). */
function listOf(root: Obj, key: string, storage: string): unknown[] | undefined {
  const direct = root[key];
  if (Array.isArray(direct)) return direct;
  const inner = (isObj(root[storage]) ? root[storage] : root) as Obj;
  const data = inner.data;
  const list = isObj(data) ? data[key] : undefined;
  return Array.isArray(list) ? list : undefined;
}

function needFor(entity: Obj): string | undefined {
  const id = str(entity.entity_id);
  if (!id) return undefined;
  const domain = id.split(".")[0] ?? "";
  if (domain === "binary_sensor") {
    const cls = str(entity.device_class) ?? str(entity.original_device_class) ?? "";
    return BY_SENSOR_CLASS[cls];
  }
  if (domain === "cover") {
    const cls = str(entity.device_class) ?? str(entity.original_device_class);
    return cls === "garage" ? "garage-door" : "smart-blinds";
  }
  return BY_DOMAIN[domain];
}

const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");

/** A catalog product for a device's maker and model. Needs the same maker and a model of 4+ characters inside the product name. */
function productFor(device: Obj) {
  const maker = norm(str(device.manufacturer) ?? "");
  const model = norm(str(device.model) ?? "");
  if (!maker || model.length < 4) return undefined;
  return defaultCatalog.products.find((p) => {
    const brand = norm(p.brand);
    return !p.discontinued && (brand.includes(maker) || maker.includes(brand)) && norm(p.name).includes(model);
  });
}

/** Turns a Home Assistant areas/devices/entities export into rooms and what was recognised in each. */
export function importFromHa(text: string): HaImport {
  const bad = { ok: false as const, message: "That file doesn't look like a Home Assistant export. It needs a list of areas." };
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return bad;
  }
  if (!isObj(root)) return bad;
  const areas = listOf(root, "areas", "core.area_registry")?.filter(isObj) ?? [];
  const rooms = new Map<string, ImportedRoom>();
  for (const a of areas) {
    const id = str(a.area_id) ?? str(a.id);
    const name = str(a.name);
    if (id && name && !rooms.has(id)) rooms.set(id, { name, found: [] });
  }
  if (!rooms.size) return bad;

  const devices = (listOf(root, "devices", "core.device_registry") ?? []).filter(isObj);
  const entities = (listOf(root, "entities", "core.entity_registry") ?? []).filter(isObj);
  const deviceById = new Map<string, Obj>();
  for (const d of devices) {
    const id = str(d.id);
    if (id) deviceById.set(id, d);
  }

  const matchedDevices = new Set<string>();
  const ownedBy = new Map<string, OwnedFound>();
  for (const d of devices) {
    const product = productFor(d);
    const id = str(d.id);
    if (!product) continue;
    if (id) matchedDevices.add(id);
    const hit = ownedBy.get(product.id);
    if (hit) hit.quantity += 1;
    else ownedBy.set(product.id, { productId: product.id, name: product.name, quantity: 1 });
  }
  for (const e of entities) {
    const needId = needFor(e);
    if (!needId) continue;
    const deviceId = str(e.device_id);
    const device = deviceId ? deviceById.get(deviceId) : undefined;
    if (deviceId) matchedDevices.add(deviceId);
    const room = rooms.get(str(e.area_id) ?? str(device?.area_id) ?? "");
    if (!room) continue;
    const hit = room.found.find((f) => f.needId === needId);
    if (hit) hit.count += 1;
    else room.found.push({ needId, label: LABEL[needId] ?? needId, count: 1 });
  }

  const unmatched: string[] = [];
  for (const d of devices) {
    const id = str(d.id);
    const name = str(d.name_by_user) ?? str(d.name);
    if (name && !(id && matchedDevices.has(id)) && !unmatched.includes(name)) unmatched.push(name);
  }
  return { ok: true, rooms: [...rooms.values()], unmatched, owned: [...ownedBy.values()] };
}

/** New rooms for the plan. A name the home already has is skipped, so importing twice doesn't double up. */
export function roomsFromImport(imported: ImportedRoom[], existing: Room[]): { rooms: Room[]; skipped: string[] } {
  const have = new Set(existing.map((r) => r.name.trim().toLowerCase()));
  const taken = existing.map((r) => r.id);
  const rooms: Room[] = [];
  const skipped: string[] = [];
  for (const r of imported) {
    if (have.has(r.name.toLowerCase())) {
      skipped.push(r.name);
      continue;
    }
    have.add(r.name.toLowerCase());
    const id = uniqueId(r.name, taken);
    taken.push(id);
    rooms.push({ id, name: r.name, needs: [] });
  }
  return { rooms, skipped };
}

/** Marks the matched devices as owned. Importing the same file again keeps the larger count, so nothing doubles. */
export function ownedFromImport(home: Home, owned: OwnedFound[]): Home {
  return owned.reduce((h, o) => {
    const have = h.owned?.products?.find((p) => p.productId === o.productId)?.quantity ?? 0;
    return setOwnedProduct(h, o.productId, Math.max(have, o.quantity));
  }, home);
}

import { defaultCatalog, type Catalog, type PlanResult, type ProtocolId } from "@shp/engine";
import type { PickSummary } from "./picks";

export const EXPERT_KEY = "shp.expert";

/** Products and brands the user never wants in one plan. Saved, shared and undone with that plan. */
export interface Bans {
  products: string[];
  brands: string[];
}

export const NO_BANS: Bans = { products: [], brands: [] };
export const hasBans = (b: Bans | undefined): b is Bans => !!b && (b.products.length > 0 || b.brands.length > 0);

/** Keeps only strings, from untrusted input (links, files, old saves). */
export function cleanBans(raw: unknown): Bans {
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { products: strs(r.products), brands: strs(r.brands) };
}

export interface ExpertRow {
  slotId: string;
  room: string;
  need: string;
  productId: string;
  name: string;
  brand: string;
  tier: string;
  protocol: ProtocolId;
  protocolName: string;
  /** Hub name when the device needs one, else null. */
  hub: string | null;
  localControl: string;
  /** True when the product lists Matter over Wi-Fi. The catalog does not record Matter versions. */
  matter: boolean;
  power: string;
  quantity: number;
  lineTotal: number;
}

const productById = new Map(defaultCatalog.products.map((p) => [p.id, p]));
const protocolName = new Map(defaultCatalog.protocols.map((p) => [p.id, p.name]));
const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));
const LOCAL_BY_DESIGN: ProtocolId[] = ["zigbee", "zwave", "thread"];
const CLOUD_WORD = { local: "Local", hybrid: "Local and cloud", "cloud-only": "Cloud only" } as const;

/** One row per chosen product. Every value comes from the catalog; gaps say "Not recorded". */
export function expertRows(result: PlanResult, summary: PickSummary): ExpertRow[] {
  const rows: ExpertRow[] = [];
  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    if (!pick) continue;
    const o = pick.offering;
    const product = productById.get(o.productId);
    const cloud = product?.running?.cloud;
    rows.push({
      slotId: slot.id,
      room: slot.roomName,
      need: slot.needLabel,
      productId: o.productId,
      name: o.name,
      brand: o.brand,
      tier: o.tier,
      protocol: o.protocolUsed,
      protocolName: protocolName.get(o.protocolUsed) ?? o.protocolUsed,
      hub: o.via.kind === "hub" ? hubName.get(o.via.hubId) ?? o.via.hubId : null,
      localControl: LOCAL_BY_DESIGN.includes(o.protocolUsed) ? "Local by design" : cloud ? CLOUD_WORD[cloud] : "Not recorded",
      matter: product?.protocols.includes("matter-wifi") ?? false,
      power: o.power,
      quantity: slot.quantity,
      lineTotal: pick.lineTotal,
    });
  }
  return rows;
}

export function protocolCounts(rows: ExpertRow[]): Array<{ protocol: ProtocolId; name: string; devices: number }> {
  const counts = new Map<ProtocolId, { name: string; devices: number }>();
  for (const r of rows) {
    const c = counts.get(r.protocol) ?? { name: r.protocolName, devices: 0 };
    c.devices += r.quantity;
    counts.set(r.protocol, c);
  }
  return [...counts].map(([protocol, c]) => ({ protocol, ...c })).sort((a, b) => b.devices - a.devices);
}

const MESH: ProtocolId[] = ["zigbee", "thread", "zwave"];

/** Mains-powered mesh devices normally relay for the others; battery ones usually don't. Counts only, no range claims. */
export function meshNotes(rows: ExpertRow[]): string[] {
  const notes: string[] = [];
  for (const p of MESH) {
    const mine = rows.filter((r) => r.protocol === p);
    if (!mine.length) continue;
    const sum = (pred: (r: ExpertRow) => boolean) => mine.filter(pred).reduce((n, r) => n + r.quantity, 0);
    const mains = sum((r) => r.power !== "battery");
    const battery = sum((r) => r.power === "battery");
    notes.push(`${mine[0]!.protocolName}: ${mains} mains-powered and ${battery} battery device${battery === 1 ? "" : "s"}. Mains-powered ones normally relay for the rest.`);
  }
  return notes;
}

export function toggleBan(bans: Bans, kind: keyof Bans, value: string): Bans {
  const list = bans[kind];
  return { ...bans, [kind]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] };
}

/** The catalog the planner should use. Returns the same object when nothing is banned. */
export function applyBans(catalog: Catalog, bans: Bans): Catalog {
  if (!bans.products.length && !bans.brands.length) return catalog;
  return { ...catalog, products: catalog.products.filter((p) => !bans.products.includes(p.id) && !bans.brands.includes(p.brand)) };
}

/** Overrides that choose this product in every slot that offers it. */
export function pinProduct(result: PlanResult, productId: string): Record<string, string> {
  const pins: Record<string, string> = {};
  for (const o of result.offerings) if (o.productId === productId) pins[o.slotId] = productId;
  return pins;
}

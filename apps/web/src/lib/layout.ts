import type { PlanResult, Slot } from "@shp/engine";

/** Floor-plan geometry in SVG user units. */
export const ROOM_W = 320;
export const ROOM_H = 240;
export const MARGIN = 70; // space around the house for outdoor devices
const MAX_ROW = ROOM_W * 3;
const INSET = 28;
const DOOR_W = 46;
const MAX_ICONS_PER_SLOT = 8;

export type Side = "top" | "right" | "bottom" | "left";

export interface RoomBox {
  roomId: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  exterior: Record<Side, boolean>;
  door: { x: number; y: number; exterior: boolean };
  /** Where an outside entrance goes: the interior door if it's exterior, else the middle of an exterior wall. */
  entry: { x: number; y: number; side: Side };
  windows: Array<{ x: number; y: number; side: Side }>;
}

export type Layer = "lights" | "power" | "sensors" | "security" | "climate";

export interface DeviceNode {
  /** Stable per-device key: `${slotId}#${index}` (plus `~3way` for a companion switch). */
  key: string;
  slotId: string;
  roomId: string;
  deviceClass: string | null;
  layer: Layer;
  x: number;
  y: number;
  outdoor: boolean;
  /** Field of view (cameras) or detection zone (motion), angle in degrees, 0 = +x, clockwise. */
  cone?: { angle: number; spread: number; radius: number };
  companion?: boolean;
}

export interface HouseLayout {
  rooms: RoomBox[];
  devices: DeviceNode[];
  width: number;
  height: number;
}

const classLayer: Record<string, Layer> = {
  "smart-bulb": "lights",
  "dimmer-switch": "lights",
  "onoff-switch": "lights",
  "smart-plug": "power",
  "in-wall-outlet": "power",
  "contact-sensor": "sensors",
  "motion-sensor": "sensors",
  thermostat: "climate",
  "retrofit-lock": "security",
  "smart-deadbolt": "security",
  "indoor-camera": "security",
  "outdoor-camera": "security",
  "video-doorbell": "security",
};

export const layerOf = (deviceClass: string | null): Layer => (deviceClass && classLayer[deviceClass]) || "power";

/** Pack rooms into rows (garages are wider), mark exterior walls, and place a door + windows. */
export function layoutRooms(rooms: Array<{ id: string; name: string }>): { rooms: RoomBox[]; width: number; height: number } {
  const rows: Array<Array<{ id: string; name: string; w: number }>> = [];
  let row: Array<{ id: string; name: string; w: number }> = [];
  let rowW = 0;
  for (const r of rooms) {
    const w = /garage/i.test(r.name) ? ROOM_W * 1.4 : ROOM_W;
    if (row.length && rowW + w > MAX_ROW) {
      rows.push(row);
      row = [];
      rowW = 0;
    }
    row.push({ ...r, w });
    rowW += w;
  }
  if (row.length) rows.push(row);

  const boxes: RoomBox[] = [];
  rows.forEach((cells, ri) => {
    let x = 0;
    cells.forEach((c, ci) => {
      boxes.push({
        roomId: c.id,
        name: c.name,
        x,
        y: ri * ROOM_H,
        w: c.w,
        h: ROOM_H,
        exterior: { top: ri === 0, left: ci === 0, right: ci === cells.length - 1, bottom: false },
        door: { x: 0, y: 0, exterior: false },
        entry: { x: 0, y: 0, side: "bottom" },
        windows: [],
      });
      x += c.w;
    });
  });

  // Bottom is exterior when nothing in the next row overlaps horizontally.
  for (const b of boxes) {
    b.exterior.bottom = !boxes.some((o) => o.y === b.y + b.h && o.x < b.x + b.w && o.x + o.w > b.x);
    b.door = { x: b.x + b.w * 0.25, y: b.y + b.h, exterior: b.exterior.bottom };
    const side: Side = b.exterior.bottom ? "bottom" : firstExteriorSide(b);
    b.entry =
      side === "bottom"
        ? { x: b.door.x, y: b.door.y, side }
        : side === "top"
          ? { x: b.x + b.w * 0.5, y: b.y, side }
          : { x: side === "left" ? b.x : b.x + b.w, y: b.y + b.h * 0.72, side };
    const ent = b.entry.side;
    if (b.exterior.top)
      b.windows.push(
        { x: b.x + b.w * (ent === "top" ? 0.22 : 0.35), y: b.y, side: "top" },
        { x: b.x + b.w * (ent === "top" ? 0.8 : 0.72), y: b.y, side: "top" },
      );
    if (b.exterior.left) b.windows.push({ x: b.x, y: b.y + b.h * (ent === "left" ? 0.3 : 0.45), side: "left" });
    if (b.exterior.right) b.windows.push({ x: b.x + b.w, y: b.y + b.h * (ent === "right" ? 0.3 : 0.45), side: "right" });
  }

  const width = Math.max(0, ...boxes.map((b) => b.x + b.w));
  const height = Math.max(0, ...boxes.map((b) => b.y + b.h));
  return { rooms: boxes, width, height };
}

function firstExteriorSide(b: RoomBox): Side {
  return (["top", "right", "left", "bottom"] as Side[]).find((s) => b.exterior[s]) ?? "top";
}

const outwardAngle: Record<Side, number> = { top: -90, right: 0, bottom: 90, left: 180 };
const inwardNormal: Record<Side, [number, number]> = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] };

/** Where the i-th device of a class goes inside (or outside) its room. */
function place(slot: Slot, i: number, n: number, b: RoomBox): Omit<DeviceNode, "key" | "slotId" | "roomId" | "deviceClass" | "layer"> {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const L = b.x + INSET;
  const R = b.x + b.w - INSET;
  const T = b.y + INSET;
  const B = b.y + b.h - INSET;
  const toCenter = (x: number, y: number) => (Math.atan2(cy - y, cx - x) * 180) / Math.PI;

  switch (slot.deviceClass) {
    case "smart-bulb": {
      const cols = Math.ceil(Math.sqrt(n));
      const rows = Math.ceil(n / cols);
      const gx = Math.min(90, (b.w - 2 * INSET) / cols);
      const gy = Math.min(70, (b.h - 2 * INSET) / rows);
      const c = i % cols;
      const r = Math.floor(i / cols);
      return { x: cx + (c - (cols - 1) / 2) * gx, y: cy - 10 + (r - (rows - 1) / 2) * gy, outdoor: false };
    }
    case "dimmer-switch":
    case "onoff-switch":
      return { x: b.door.x + DOOR_W / 2 + 18 + i * 22, y: B + 8, outdoor: false };
    case "smart-plug":
    case "in-wall-outlet": {
      const spots = [
        [L - 8, b.y + b.h * 0.72],
        [R + 8, b.y + b.h * 0.72],
        [L - 8, b.y + b.h * 0.3],
        [R + 8, b.y + b.h * 0.3],
        [b.x + b.w * 0.6, B + 8],
        [b.x + b.w * 0.5, T - 8],
      ];
      const [x, y] = spots[i % spots.length]!;
      return { x: x!, y: y! + Math.floor(i / spots.length) * 18, outdoor: false };
    }
    case "contact-sensor": {
      const openings = [{ x: b.door.x, y: b.door.y, side: "bottom" as Side }, ...b.windows];
      const o = openings[i % openings.length]!;
      const inward = { top: [0, 14], bottom: [0, -14], left: [14, 0], right: [-14, 0] }[o.side];
      return { x: o.x + inward[0]! + Math.floor(i / openings.length) * 16, y: o.y + inward[1]!, outdoor: false };
    }
    case "motion-sensor": {
      const corners = [
        [R, T],
        [L, T],
        [R, B],
        [L, B],
      ];
      const [x, y] = corners[i % 4]!;
      return { x: x!, y: y!, outdoor: false, cone: { angle: toCenter(x!, y!), spread: 90, radius: Math.min(b.w, b.h) * 0.75 } };
    }
    case "thermostat":
      return { x: L - 6, y: b.y + b.h * 0.5 + i * 22, outdoor: false };
    case "retrofit-lock":
    case "smart-deadbolt": {
      // Inside the outside entrance, beside the door.
      const e = b.entry;
      const [nx, ny] = inwardNormal[e.side];
      const off = DOOR_W / 2 + 14 + i * 22;
      return { x: e.x + nx * 20 - Math.abs(ny) * off, y: e.y + ny * 20 - Math.abs(nx) * off, outdoor: false };
    }
    case "indoor-camera": {
      const corners = [
        [L, T],
        [R, B],
        [R, T],
        [L, B],
      ];
      const [x, y] = corners[i % 4]!;
      return { x: x!, y: y!, outdoor: false, cone: { angle: toCenter(x!, y!), spread: 70, radius: Math.min(b.w, b.h) * 0.85 } };
    }
    case "outdoor-camera": {
      const side = firstExteriorSide(b);
      const along = i % 2 === 0 ? 0.12 : 0.88;
      const pos: Record<Side, [number, number]> = {
        top: [b.x + b.w * along, b.y - 22],
        bottom: [b.x + b.w * along, b.y + b.h + 22],
        left: [b.x - 22, b.y + b.h * along],
        right: [b.x + b.w + 22, b.y + b.h * along],
      };
      const [x, y] = pos[side];
      const spread = 80;
      const tilt = i % 2 === 0 ? -25 : 25;
      return { x, y, outdoor: true, cone: { angle: outwardAngle[side] + (side === "top" || side === "bottom" ? -tilt : tilt), spread, radius: 120 } };
    }
    case "video-doorbell": {
      // Outside the entrance, beside the door, looking out.
      const e = b.entry;
      const [nx, ny] = inwardNormal[e.side];
      const off = DOOR_W / 2 + 16 + i * 22;
      return {
        x: e.x - nx * 22 + Math.abs(ny) * off,
        y: e.y - ny * 22 + Math.abs(nx) * off,
        outdoor: true,
        cone: { angle: outwardAngle[e.side], spread: 100, radius: 70 },
      };
    }
    default:
      return { x: cx + i * 20, y: cy + 40, outdoor: false };
  }
}

/** Compute device positions for every slot in the plan. Quantity > 8 is capped visually. */
export function layoutHouse(result: PlanResult, rooms: Array<{ id: string; name: string }>): HouseLayout {
  const { rooms: boxes, width, height } = layoutRooms(rooms);
  const boxById = new Map(boxes.map((b) => [b.roomId, b]));
  const devices: DeviceNode[] = [];

  for (const b of boxes) {
    const slots = result.slots.filter((s) => s.roomId === b.roomId);
    // Index devices per class so two slots of the same class don't stack.
    const perClass = new Map<string, number>();
    const totals = new Map<string, number>();
    for (const s of slots) totals.set(s.deviceClass ?? "?", (totals.get(s.deviceClass ?? "?") ?? 0) + Math.min(s.quantity, MAX_ICONS_PER_SLOT));

    for (const s of slots) {
      const cls = s.deviceClass ?? "?";
      const count = Math.min(s.quantity, MAX_ICONS_PER_SLOT);
      for (let k = 0; k < count; k++) {
        const idx = perClass.get(cls) ?? 0;
        perClass.set(cls, idx + 1);
        const p = place(s, idx, totals.get(cls)!, boxById.get(s.roomId)!);
        devices.push({ key: `${s.id}#${k}`, slotId: s.id, roomId: s.roomId, deviceClass: s.deviceClass, layer: layerOf(s.deviceClass), ...p });
      }
      // A 3-way circuit gets a companion control on the far wall.
      if (s.threeWay && (s.deviceClass === "dimmer-switch" || s.deviceClass === "onoff-switch")) {
        devices.push({
          key: `${s.id}#0~3way`,
          slotId: s.id,
          roomId: s.roomId,
          deviceClass: s.deviceClass,
          layer: "lights",
          x: b.x + b.w - INSET + 8,
          y: b.y + b.h * 0.5,
          outdoor: false,
          companion: true,
        });
      }
    }
  }
  return { rooms: boxes, devices, width, height };
}

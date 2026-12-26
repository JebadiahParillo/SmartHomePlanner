import type { PlanResult, Slot } from "@shp/engine";
import { exteriorSides, isOutsideAt, sideOfOpening, syncPlan, emptyPlan, type FloorPlan, type Opening, type Side } from "./floorplan";
export type { Side } from "./floorplan";

/** Floor-plan geometry in SVG user units. */
export { ROOM_W, ROOM_H } from "./floorplan";
export const MARGIN = 70; // space around the house for outdoor devices
const INSET = 28;
const DOOR_W = 46;
const MAX_ICONS_PER_SLOT = 8;

export interface RoomBox {
  roomId: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  exterior: Record<Side, boolean>;
  /** The room's main door (first door on its walls); `virtual` when the room has no door drawn. */
  door: { x: number; y: number; side: Side; exterior: boolean; virtual: boolean };
  /** Where an outside entrance is: a door on an exterior wall, else a suggested spot (`suggested`). */
  entry: { x: number; y: number; side: Side; suggested: boolean };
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
  openings: Opening[];
  /** Bounding box of the rooms. */
  minX: number;
  minY: number;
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
  keypad: "security",
  siren: "security",
  "motion-sensor": "sensors",
  thermostat: "climate",
  "retrofit-lock": "security",
  "smart-deadbolt": "security",
  "indoor-camera": "security",
  "outdoor-camera": "security",
  "video-doorbell": "security",
  "leak-sensor": "sensors",
  "smoke-co-alarm": "sensors",
  "blind-retrofit": "climate",
  "motorized-shade": "climate",
  "garage-controller": "security",
  "fan-control": "climate",
  "energy-plug": "power",
  "energy-panel-monitor": "power",
  "smart-speaker": "power",
  "smart-display": "power",
};

export const layerOf = (deviceClass: string | null): Layer => (deviceClass && classLayer[deviceClass]) || "power";

/** Turn the editable floor plan into room boxes with exterior walls, door, windows and entrance. */
export function buildRoomBoxes(plan: FloorPlan, rooms: Array<{ id: string; name: string }>): RoomBox[] {
  const rects = rooms.map((r) => plan.rooms[r.id]).filter((r): r is NonNullable<typeof r> => Boolean(r));
  return rooms.flatMap((room) => {
    const r = plan.rooms[room.id];
    if (!r) return [];
    const exterior = exteriorSides(r, rects);
    const mine = plan.openings
      .map((o) => ({ o, side: sideOfOpening(r, o) }))
      .filter((x): x is { o: Opening; side: Side } => x.side !== null);
    const doors = mine.filter((m) => m.o.kind === "door");
    const firstDoor = doors[0];
    const door = firstDoor
      ? { x: firstDoor.o.x, y: firstDoor.o.y, side: firstDoor.side, exterior: isOutsideAt(firstDoor.o, firstDoor.side, rects), virtual: false }
      : { x: r.x + r.w * 0.25, y: r.y + r.h, side: "bottom" as Side, exterior: exterior.bottom, virtual: true };
    const outside = doors.find((d) => isOutsideAt(d.o, d.side, rects));
    const side = firstExteriorSide(exterior);
    const entry = outside
      ? { x: outside.o.x, y: outside.o.y, side: outside.side, suggested: false }
      : {
          ...(side === "top" || side === "bottom"
            ? { x: r.x + r.w * 0.5, y: side === "top" ? r.y : r.y + r.h }
            : { x: side === "left" ? r.x : r.x + r.w, y: r.y + r.h * 0.72 }),
          side,
          suggested: true,
        };
    return [
      {
        roomId: room.id,
        name: room.name,
        ...r,
        exterior,
        door,
        entry,
        windows: mine.filter((m) => m.o.kind === "window").map((m) => ({ x: m.o.x, y: m.o.y, side: m.side })),
      },
    ];
  });
}

/** Default layout (no edits yet) for a list of rooms. */
export function layoutRooms(rooms: Array<{ id: string; name: string }>): { rooms: RoomBox[]; width: number; height: number } {
  const plan = syncPlan(emptyPlan(), rooms);
  const boxes = buildRoomBoxes(plan, rooms);
  return { rooms: boxes, width: Math.max(0, ...boxes.map((b) => b.x + b.w)), height: Math.max(0, ...boxes.map((b) => b.y + b.h)) };
}

function firstExteriorSide(exterior: Record<Side, boolean>): Side {
  return (["top", "right", "left", "bottom"] as Side[]).find((s) => exterior[s]) ?? "top";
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
    case "onoff-switch": {
      // On the wall just inside the door, beside the latch side.
      const [nx, ny] = inwardNormal[b.door.side];
      const off = DOOR_W / 2 + 18 + i * 22;
      return { x: b.door.x + nx * 20 + Math.abs(ny) * off, y: b.door.y + ny * 20 + Math.abs(nx) * off, outdoor: false };
    }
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
      const openings = [...(b.door.virtual ? [] : [{ x: b.door.x, y: b.door.y, side: b.door.side }]), ...b.windows];
      if (!openings.length) return { x: cx, y: B, outdoor: false };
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
      const side = firstExteriorSide(b.exterior);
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
export function layoutHouse(
  result: PlanResult,
  rooms: Array<{ id: string; name: string }>,
  plan: FloorPlan = syncPlan(emptyPlan(), rooms),
): HouseLayout {
  const boxes = buildRoomBoxes(plan, rooms);
  const minX = Math.min(0, ...boxes.map((b) => b.x));
  const minY = Math.min(0, ...boxes.map((b) => b.y));
  const width = Math.max(0, ...boxes.map((b) => b.x + b.w)) - minX;
  const height = Math.max(0, ...boxes.map((b) => b.y + b.h)) - minY;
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
  return { rooms: boxes, devices, openings: plan.openings, minX, minY, width, height };
}

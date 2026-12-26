import { MIN_H, MIN_W, moveRoom, resizeRoom, snapToWall, type FloorPlan } from "./floorplan";

/** One arrow-key press or button tap moves this far: half a foot (the plan draws 24 units to a foot). */
export const STEP = 12;

/** The move an arrow key stands for, or null for any other key. */
export function arrowDelta(key: string): { dx: number; dy: number } | null {
  switch (key) {
    case "ArrowLeft": return { dx: -STEP, dy: 0 };
    case "ArrowRight": return { dx: STEP, dy: 0 };
    case "ArrowUp": return { dx: 0, dy: -STEP };
    case "ArrowDown": return { dx: 0, dy: STEP };
    default: return null;
  }
}

/** Keyboard and button alternatives to dragging. Each one gives the same result as the drag it replaces. */
export function nudgeRoom(plan: FloorPlan, id: string, dx: number, dy: number): FloorPlan {
  const from = plan.rooms[id];
  if (!from) return plan;
  return moveRoom(plan, id, { ...from, x: from.x + dx, y: from.y + dy }, from, plan.openings);
}

/** Grow or shrink from the right and bottom edges. */
export function resizeRoomBy(plan: FloorPlan, id: string, dw: number, dh: number): FloorPlan {
  const from = plan.rooms[id];
  if (!from) return plan;
  return resizeRoom(plan, id, { ...from, w: Math.max(MIN_W, from.w + dw), h: Math.max(MIN_H, from.h + dh) }, from, plan.openings);
}

export function nudgeOpening(plan: FloorPlan, id: string, dx: number, dy: number): FloorPlan {
  const o = plan.openings.find((x) => x.id === id);
  if (!o) return plan;
  const snapped = snapToWall({ x: o.x + dx, y: o.y + dy }, Object.values(plan.rooms), o.len);
  if (!snapped) return plan;
  return { ...plan, openings: plan.openings.map((x) => (x.id === id ? { ...x, ...snapped } : x)) };
}

type Offsets = Record<string, { dx: number; dy: number }>;

/** `drawn` is where the device sits now, relative to its room, for a device nobody has moved yet. */
export function nudgeDevice(offsets: Offsets, key: string, drawn: { dx: number; dy: number }, dx: number, dy: number): Offsets {
  const cur = offsets[key] ?? drawn;
  return { ...offsets, [key]: { dx: cur.dx + dx, dy: cur.dy + dy } };
}

export function nudgeHub(hubPos: FloorPlan["hubPos"], id: string, from: { x: number; y: number }, dx: number, dy: number) {
  return { ...hubPos, [id]: { x: Math.round(from.x + dx), y: Math.round(from.y + dy) } };
}

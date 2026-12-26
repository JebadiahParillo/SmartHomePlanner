/**
 * Editable floor plan: room rectangles plus doors/windows that sit on walls.
 * Stored separately from the engine's Home (the engine doesn't need geometry).
 */
import { meshRules } from "@shp/engine";

export const ROOM_W = 320;
export const ROOM_H = 240;
export const GRID = 10;
export const MIN_W = 120;
export const MIN_H = 100;
export const SNAP = 14; // edge-to-edge snapping distance
const WALL_TOL = 6; // how close an opening must be to count as "on" a wall
const MAX_ROW = ROOM_W * 3;

export type Side = "top" | "right" | "bottom" | "left";
export type Orient = "h" | "v";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Opening {
  id: string;
  kind: "door" | "window";
  /** Center point, always on a wall line. */
  x: number;
  y: number;
  orient: Orient;
  len: number;
}

/** An uploaded floor-plan picture drawn under the rooms (kept as a small data URL so it saves with the plan). */
export interface Background {
  href: string;
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
}

export interface FloorPlan {
  rooms: Record<string, Rect>;
  /** Optional picture to trace over. */
  background?: Background;
  /** Where the user dragged each hub; hubs without an entry get an automatic spot. */
  hubPos?: Record<string, { x: number; y: number }>;
  /** Where the user dragged each device, relative to its room, so devices follow when a room moves. */
  deviceOffsets?: Record<string, { dx: number; dy: number }>;
  openings: Opening[];
  /** Rooms that already got their default door/window, so deleting them doesn't bring them back. */
  seeded: string[];
}

export const emptyPlan = (): FloorPlan => ({ rooms: {}, openings: [], seeded: [] });

export const DOOR_LEN = 46;
export const WINDOW_LEN = 52;

const snapGrid = (v: number) => Math.round(v / GRID) * GRID;
let seq = 0;
export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Default packing used for rooms that don't have a rectangle yet (garages wider). */
export function defaultRects(rooms: Array<{ id: string; name: string }>): Record<string, Rect> {
  const out: Record<string, Rect> = {};
  let x = 0;
  let y = 0;
  for (const r of rooms) {
    const w = /garage/i.test(r.name) ? ROOM_W * 1.4 : ROOM_W;
    if (x > 0 && x + w > MAX_ROW) {
      x = 0;
      y += ROOM_H;
    }
    out[r.id] = { x, y, w, h: ROOM_H };
    x += w;
  }
  return out;
}

export function wallOf(r: Rect, side: Side): { x1: number; y1: number; x2: number; y2: number; orient: Orient } {
  switch (side) {
    case "top":
      return { x1: r.x, y1: r.y, x2: r.x + r.w, y2: r.y, orient: "h" };
    case "bottom":
      return { x1: r.x, y1: r.y + r.h, x2: r.x + r.w, y2: r.y + r.h, orient: "h" };
    case "left":
      return { x1: r.x, y1: r.y, x2: r.x, y2: r.y + r.h, orient: "v" };
    case "right":
      return { x1: r.x + r.w, y1: r.y, x2: r.x + r.w, y2: r.y + r.h, orient: "v" };
  }
}

const SIDES: Side[] = ["top", "right", "bottom", "left"];

/** A wall is exterior unless at least half of it is shared with another room's opposite wall. */
export function exteriorSides(r: Rect, others: Rect[]): Record<Side, boolean> {
  const shared = (side: Side) => {
    const w = wallOf(r, side);
    let covered = 0;
    for (const o of others) {
      if (o === r) continue;
      if (side === "top" && Math.abs(o.y + o.h - r.y) <= 2) covered += overlap(r.x, r.x + r.w, o.x, o.x + o.w);
      if (side === "bottom" && Math.abs(o.y - (r.y + r.h)) <= 2) covered += overlap(r.x, r.x + r.w, o.x, o.x + o.w);
      if (side === "left" && Math.abs(o.x + o.w - r.x) <= 2) covered += overlap(r.y, r.y + r.h, o.y, o.y + o.h);
      if (side === "right" && Math.abs(o.x - (r.x + r.w)) <= 2) covered += overlap(r.y, r.y + r.h, o.y, o.y + o.h);
    }
    const len = w.orient === "h" ? r.w : r.h;
    return covered / len >= 0.5;
  };
  return Object.fromEntries(SIDES.map((s) => [s, !shared(s)])) as Record<Side, boolean>;
}

const overlap = (a1: number, a2: number, b1: number, b2: number) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

const OUTWARD: Record<Side, [number, number]> = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };

/** True when the spot just beyond this wall point (on the given side) isn't inside any room. */
export function isOutsideAt(p: { x: number; y: number }, side: Side, rects: Rect[]): boolean {
  const [nx, ny] = OUTWARD[side];
  const q = { x: p.x + nx * 8, y: p.y + ny * 8 };
  return !rects.some((r) => q.x > r.x && q.x < r.x + r.w && q.y > r.y && q.y < r.y + r.h);
}

/** Which side of a room an opening sits on, if any. */
export function sideOfOpening(r: Rect, o: Opening): Side | null {
  for (const s of SIDES) {
    const w = wallOf(r, s);
    if (w.orient !== o.orient) continue;
    if (w.orient === "h" && Math.abs(o.y - w.y1) <= WALL_TOL && o.x >= w.x1 - 1 && o.x <= w.x2 + 1) return s;
    if (w.orient === "v" && Math.abs(o.x - w.x1) <= WALL_TOL && o.y >= w.y1 - 1 && o.y <= w.y2 + 1) return s;
  }
  return null;
}

/** Project a point onto the nearest wall of any room (keeping the opening fully on the wall). */
export function snapToWall(p: { x: number; y: number }, rects: Rect[], len: number): { x: number; y: number; orient: Orient } | null {
  let best: { x: number; y: number; orient: Orient; d: number } | null = null;
  for (const r of rects)
    for (const s of SIDES) {
      const w = wallOf(r, s);
      const half = Math.min(len / 2, (w.orient === "h" ? r.w : r.h) / 2);
      const x = w.orient === "h" ? clamp(p.x, w.x1 + half, w.x2 - half) : w.x1;
      const y = w.orient === "v" ? clamp(p.y, w.y1 + half, w.y2 - half) : w.y1;
      const d = Math.hypot(p.x - x, p.y - y);
      if (!best || d < best.d) best = { x, y, orient: w.orient, d };
    }
  return best && { x: best.x, y: best.y, orient: best.orient };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Snap a moved/resized rectangle to the grid and to nearby edges of other rooms. */
export function snapRect(r: Rect, others: Rect[], mode: "move" | Partial<Record<Side, true>>): Rect {
  let { x, y, w, h } = r;
  const xs = others.flatMap((o) => [o.x, o.x + o.w]);
  const ys = others.flatMap((o) => [o.y, o.y + o.h]);
  const near = (v: number, cands: number[]) => {
    let best: number | null = null;
    for (const c of cands) if (Math.abs(c - v) <= SNAP && (best === null || Math.abs(c - v) < Math.abs(best - v))) best = c;
    return best;
  };
  if (mode === "move") {
    const sx = near(x, xs) ?? (near(x + w, xs) !== null ? near(x + w, xs)! - w : null);
    const sy = near(y, ys) ?? (near(y + h, ys) !== null ? near(y + h, ys)! - h : null);
    x = sx ?? snapGrid(x);
    y = sy ?? snapGrid(y);
  } else {
    if (mode.left) {
      const nx = near(x, xs) ?? snapGrid(x);
      w = w + (x - nx);
      x = nx;
    }
    if (mode.top) {
      const ny = near(y, ys) ?? snapGrid(y);
      h = h + (y - ny);
      y = ny;
    }
    if (mode.right) w = (near(x + w, xs) ?? snapGrid(x + w)) - x;
    if (mode.bottom) h = (near(y + h, ys) ?? snapGrid(y + h)) - y;
  }
  return { x, y, w: Math.max(MIN_W, w), h: Math.max(MIN_H, h) };
}

/** Free spot for a new room: to the right of everything, top-aligned. */
function nextFreeRect(rects: Rect[]): Rect {
  if (!rects.length) return { x: 0, y: 0, w: ROOM_W, h: ROOM_H };
  const maxX = Math.max(...rects.map((r) => r.x + r.w));
  const minY = Math.min(...rects.map((r) => r.y));
  return { x: maxX, y: minY, w: ROOM_W, h: ROOM_H };
}

/**
 * Make sure every room has a rectangle and starter openings; drop rectangles for removed rooms.
 * The first time (empty plan) uses the default packing; later rooms go to the right of the house.
 */
export function syncPlan(plan: FloorPlan, rooms: Array<{ id: string; name: string }>): FloorPlan {
  const ids = new Set(rooms.map((r) => r.id));
  const missing = rooms.filter((r) => !plan.rooms[r.id]);
  const unseeded = rooms.filter((r) => !plan.seeded.includes(r.id));
  const stale = Object.keys(plan.rooms).filter((id) => !ids.has(id));
  if (!missing.length && !unseeded.length && !stale.length) return plan;

  const nextRooms: Record<string, Rect> = {};
  for (const [id, r] of Object.entries(plan.rooms)) if (ids.has(id)) nextRooms[id] = r;
  if (Object.keys(nextRooms).length === 0) Object.assign(nextRooms, defaultRects(rooms));
  else for (const r of missing) nextRooms[r.id] = nextFreeRect(Object.values(nextRooms));

  // Openings that no longer touch any room are dropped.
  const rectList = Object.values(nextRooms);
  const openings = plan.openings.filter((o) => rectList.some((r) => sideOfOpening(r, o)));

  // Seed a door (bottom wall) and windows (exterior top/side walls) for new rooms.
  for (const room of unseeded) {
    const r = nextRooms[room.id]!;
    if (openings.some((o) => sideOfOpening(r, o))) continue;
    const ext = exteriorSides(r, rectList);
    openings.push({ id: newId("door"), kind: "door", x: snapGrid(r.x + r.w * 0.25), y: r.y + r.h, orient: "h", len: DOOR_LEN });
    if (ext.top) {
      openings.push({ id: newId("win"), kind: "window", x: snapGrid(r.x + r.w * 0.35), y: r.y, orient: "h", len: WINDOW_LEN });
      openings.push({ id: newId("win"), kind: "window", x: snapGrid(r.x + r.w * 0.72), y: r.y, orient: "h", len: WINDOW_LEN });
    }
    if (ext.left) openings.push({ id: newId("win"), kind: "window", x: r.x, y: snapGrid(r.y + r.h * 0.45), orient: "v", len: WINDOW_LEN });
    if (ext.right) openings.push({ id: newId("win"), kind: "window", x: r.x + r.w, y: snapGrid(r.y + r.h * 0.45), orient: "v", len: WINDOW_LEN });
  }

  return {
    ...plan,
    rooms: nextRooms,
    openings,
    seeded: [...new Set([...plan.seeded.filter((id) => ids.has(id)), ...rooms.map((r) => r.id)])],
  };
}

/** Moving a room carries the doors/windows on its walls along with it. */
export function moveRoom(plan: FloorPlan, roomId: string, to: Rect, from: Rect, openingsAtStart: Opening[]): FloorPlan {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const attached = new Set(openingsAtStart.filter((o) => sideOfOpening(from, o)).map((o) => o.id));
  return {
    ...plan,
    rooms: { ...plan.rooms, [roomId]: to },
    openings: openingsAtStart.map((o) => (attached.has(o.id) ? { ...o, x: o.x + dx, y: o.y + dy } : o)),
  };
}

/** Resizing keeps openings on the walls that moved, clamped to the new wall length. */
export function resizeRoom(plan: FloorPlan, roomId: string, to: Rect, from: Rect, openingsAtStart: Opening[]): FloorPlan {
  const openings = openingsAtStart.map((o) => {
    const side = sideOfOpening(from, o);
    if (!side) return o;
    const w = wallOf(to, side);
    const half = o.len / 2;
    return w.orient === "h"
      ? { ...o, y: w.y1, x: clamp(o.x, w.x1 + half, Math.max(w.x1 + half, w.x2 - half)) }
      : { ...o, x: w.x1, y: clamp(o.y, w.y1 + half, Math.max(w.y1 + half, w.y2 - half)) };
  });
  return { ...plan, rooms: { ...plan.rooms, [roomId]: to }, openings };
}

export function bounds(rects: Rect[]): Rect {
  if (!rects.length) return { x: 0, y: 0, w: ROOM_W, h: ROOM_H };
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y };
}

/** Size an uploaded picture to the house width (or a default), keeping its shape. */
export function fitBackground(img: { w: number; h: number }, house: Rect): Omit<Background, "href"> {
  const w = house.w > 0 ? house.w : ROOM_W * 2;
  return { x: house.x, y: house.y, w, h: Math.round((w * img.h) / img.w), opacity: 0.5 };
}

/** Rough indoor radio range per protocol, in feet. Real range depends on walls, materials and interference. */
const RANGE_FT: Record<string, number> = Object.fromEntries(Object.entries(meshRules.protocols).map(([id, r]) => [id, r.rangeFeet.value]));
export const RANGE_NOTE = "Approximate open-room range. Walls, floors and metal shorten it; mains-powered devices extend a Thread or Zigbee mesh.";

export function hubRange(protocol: string): { feet: number } | null {
  const feet = RANGE_FT[protocol];
  return feet ? { feet } : null;
}

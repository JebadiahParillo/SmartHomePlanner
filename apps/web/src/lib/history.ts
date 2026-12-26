import type { Home } from "@shp/engine";
import type { FloorPlan } from "./floorplan";
import type { Bans } from "./expert";
import type { Goal } from "./wizard";

/** What undo brings back: every edit to the plan, but not which wizard step you are on. */
export interface Snapshot {
  home: Home;
  ecosystemId: string;
  /** Absent means none. */
  secondEcosystemId?: string | null;
  tier: number;
  fewestHubs: boolean;
  goals: Goal[];
  overrides: Record<string, string>;
  floorPlan: FloorPlan;
  /** Absent means none. */
  bans?: Bans;
}
export interface Version {
  label: string;
  at: number;
  snap: Snapshot;
}
/** Versions oldest first; `index` is the one on screen. Kept in memory only. */
export interface History {
  versions: Version[];
  index: number;
}

export const HISTORY_CAP = 50;
/** Edits closer together than this (typing, dragging) count as one step. */
const MERGE_MS = 800;

export const newHistory = (snap: Snapshot, at: number): History => ({ versions: [{ label: "Start", at, snap }], index: 0 });

const same = (a: Snapshot, b: Snapshot) => JSON.stringify(a) === JSON.stringify(b);

export function describeChange(a: Snapshot, b: Snapshot): string {
  const ra = a.home.rooms;
  const rb = b.home.rooms;
  if (rb.length > ra.length) return `Added room ${rb.find((r) => !ra.some((x) => x.id === r.id))?.name ?? ""}`.trim();
  if (rb.length < ra.length) return `Removed room ${ra.find((r) => !rb.some((x) => x.id === r.id))?.name ?? ""}`.trim();
  if (JSON.stringify(a.home) !== JSON.stringify(b.home)) return "Edited rooms and devices";
  if (a.ecosystemId !== b.ecosystemId) return "Changed ecosystem";
  if ((a.secondEcosystemId ?? null) !== (b.secondEcosystemId ?? null)) return "Changed second ecosystem";
  if (a.tier !== b.tier) return "Changed budget level";
  if (JSON.stringify(a.goals) !== JSON.stringify(b.goals)) return "Changed goals";
  if (JSON.stringify(a.bans ?? null) !== JSON.stringify(b.bans ?? null)) return "Changed excluded products";
  if (JSON.stringify(a.overrides) !== JSON.stringify(b.overrides)) return "Picked a different product";
  return "Changed the floor plan";
}

/** Adds the new state as a version, unless nothing changed. */
export function record(h: History, snap: Snapshot, at: number): History {
  const cur = h.versions[h.index]!;
  if (same(cur.snap, snap)) return h;
  const kept = h.versions.slice(0, h.index + 1);
  const merge = h.index > 0 && h.index === h.versions.length - 1 && at - cur.at < MERGE_MS;
  const before = merge ? kept[kept.length - 2]! : cur;
  const next: Version = { label: describeChange(before.snap, snap), at, snap };
  const versions = merge ? [...kept.slice(0, -1), next] : [...kept, next];
  if (versions.length > HISTORY_CAP) versions.splice(0, versions.length - HISTORY_CAP);
  return { versions, index: versions.length - 1 };
}

export const undoable = (h: History) => h.index > 0;
export const redoable = (h: History) => h.index < h.versions.length - 1;
export const undo = (h: History): History => (undoable(h) ? { ...h, index: h.index - 1 } : h);
export const redo = (h: History): History => (redoable(h) ? { ...h, index: h.index + 1 } : h);
export const jumpTo = (h: History, index: number): History => (index >= 0 && index < h.versions.length ? { ...h, index } : h);

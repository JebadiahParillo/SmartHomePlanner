import type { Home } from "@shp/engine";
import { emptyPlan, type FloorPlan } from "./floorplan";
import type { Progress } from "./progress";
import type { Phases } from "./phases";
import { cleanBans, NO_BANS, type Bans } from "./expert";
import { emptyHome, type Goal, type StepId } from "./wizard";

/** Everything the wizard remembers about one plan. */
export interface PlanData {
  home: Home;
  ecosystemId: string;
  /** A second ecosystem used alongside the first (Matter multi-admin), or null. */
  secondEcosystemId: string | null;
  tier: number;
  /** Plan with the fewest hubs (true) or take the lowest price per device (false). */
  fewestHubs: boolean;
  goals: Goal[];
  step: StepId;
  overrides: Record<string, string>;
  floorPlan: FloorPlan;
  /** Bought / installed / paired, per item. Not part of undo: it tracks the real world. */
  progress: Progress;
  /** Slots marked "Later"; the rest are Start now. */
  phases: Phases;
  /** Optional cap for Start now, in dollars. */
  budget: number | null;
  /** Products and brands left out of this plan only. */
  bans: Bans;
}
export interface SavedPlan {
  id: string;
  name: string;
  updatedAt: string;
  data: PlanData;
}
export interface PlansStore {
  currentId: string;
  plans: SavedPlan[];
}

export const PLANS_KEY = "shp.plans";

export const newPlanData = (): PlanData => ({
  home: emptyHome(),
  ecosystemId: "apple-home",
  secondEcosystemId: null,
  tier: 1,
  fewestHubs: true,
  goals: ["lights", "security"],
  step: "start",
  overrides: {},
  floorPlan: emptyPlan(),
  progress: {},
  phases: {},
  budget: null,
  bans: NO_BANS,
});

const makeId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const now = () => new Date().toISOString();

/** Picks "Name", "Name 2", "Name 3"... that is not in use. */
export function uniquePlanName(taken: string[], base: string): string {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

export function parseStore(raw: unknown): PlansStore | null {
  const s = raw as PlansStore | null;
  if (!s || typeof s !== "object" || !Array.isArray(s.plans) || s.plans.length === 0) return null;
  if (!s.plans.every((p) => p && typeof p.id === "string" && typeof p.name === "string" && p.data?.home)) return null;
  if (!s.plans.some((p) => p.id === s.currentId)) return null;
  return {
    currentId: s.currentId,
    plans: s.plans.map((p) => ({ ...p, data: { ...newPlanData(), ...p.data, fewestHubs: p.data.fewestHubs ?? false, bans: cleanBans(p.data.bans), secondEcosystemId: typeof p.data.secondEcosystemId === "string" ? p.data.secondEcosystemId : null } })),
  };
}

/** Builds the store from the old single-plan keys (migration) or from nothing. */
export function startStore(read: (key: string) => unknown): PlansStore {
  const d = newPlanData();
  const pick = <T,>(key: string, fallback: T) => (read(key) as T | undefined) ?? fallback;
  const data: PlanData = {
    home: pick("shp.home", d.home),
    ecosystemId: pick("shp.ecosystem", d.ecosystemId),
    secondEcosystemId: null,
    tier: pick("shp.tier", d.tier),
    fewestHubs: d.fewestHubs,
    goals: pick("shp.goals", d.goals),
    step: pick("shp.step", d.step),
    overrides: {},
    floorPlan: pick("shp.floorplan", d.floorPlan),
    progress: {},
    phases: {},
    budget: null,
    bans: NO_BANS,
  };
  // Device positions used to be stored on their own, for all plans.
  const offsets = read("shp.deviceOffsets") as FloorPlan["deviceOffsets"];
  if (offsets && Object.keys(offsets).length) data.floorPlan = { ...data.floorPlan, deviceOffsets: offsets };
  const id = makeId();
  return { currentId: id, plans: [{ id, name: "My plan", updatedAt: now(), data }] };
}

const current = (s: PlansStore) => s.plans.find((p) => p.id === s.currentId)!;

export function updateCurrent(s: PlansStore, data: PlanData): PlansStore {
  return { ...s, plans: s.plans.map((p) => (p.id === s.currentId ? { ...p, data, updatedAt: now() } : p)) };
}

export function switchPlan(s: PlansStore, id: string): PlansStore {
  return s.plans.some((p) => p.id === id) ? { ...s, currentId: id } : s;
}

export function duplicatePlan(s: PlansStore): PlansStore {
  const from = current(s);
  const id = makeId();
  const name = uniquePlanName(s.plans.map((p) => p.name), `${from.name} copy`);
  const copy: SavedPlan = { id, name, updatedAt: now(), data: structuredClone(from.data) };
  return { currentId: id, plans: [...s.plans, copy] };
}

export function renamePlan(s: PlansStore, id: string, name: string): PlansStore {
  const clean = name.trim();
  if (!clean) return s;
  return { ...s, plans: s.plans.map((p) => (p.id === id ? { ...p, name: clean } : p)) };
}

export function removePlan(s: PlansStore, id: string): PlansStore {
  if (s.plans.length <= 1) return s;
  const plans = s.plans.filter((p) => p.id !== id);
  return { currentId: s.currentId === id ? plans[0]!.id : s.currentId, plans };
}

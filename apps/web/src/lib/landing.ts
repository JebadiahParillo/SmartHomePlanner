import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import type { PlansStore } from "./plans";
import { translate, type Key, type Locale } from "./i18n";
import { deviceCount } from "./wizard";

export interface SavedPlanInfo {
  name: string;
  rooms: number;
  devices: number;
}

/** What the landing page offers to resume. Null when nothing has been planned yet. */
export function savedPlanInfo(store: PlansStore): SavedPlanInfo | null {
  const current = store.plans.find((p) => p.id === store.currentId);
  if (!current || current.data.home.rooms.length === 0) return null;
  return { name: current.name, rooms: current.data.home.rooms.length, devices: deviceCount(current.data.home) };
}

/** Headline numbers for the example home, worked out by the same planner the app uses. */
export function exampleSummary() {
  const summary = choosePicks(plan(sampleHome, "apple-home"), 1, {}, {});
  return { rooms: sampleHome.rooms.length, devices: deviceCount(sampleHome), total: summary.total };
}

/** The landing page's three lists in a language. English is the source: the exports below are what the tests read. */
export function landingLists(locale: Locale) {
  const t = (k: string) => translate(locale, k as Key);
  return {
    what: [0, 1, 2].map((i) => ({ title: t(`how.${i}.title`), body: t(`how.${i}.body`) })),
    trust: [0, 1, 2].map((i) => ({ title: t(`trust.${i}.title`), body: t(`trust.${i}.body`) })),
    faq: [0, 1, 2, 3, 4, 5].map((i) => ({ q: t(`faq.${i}.q`), a: t(`faq.${i}.a`) })),
  };
}

export const WHAT_YOU_GET = landingLists("en").what;
export const TRUST_POINTS = landingLists("en").trust;
export const FAQ = landingLists("en").faq;

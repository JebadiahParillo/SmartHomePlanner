import { defaultCatalog, plan, sampleHomes, type SampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { newPlanData, type PlanData } from "./plans";
import { deviceCount } from "./wizard";

export interface GalleryCard {
  id: string;
  title: string;
  blurb: string;
  rooms: number;
  devices: number;
  total: number;
  ecosystemName: string;
}

/** Headline numbers for each sample home, worked out by the same planner the app uses. */
export function galleryCards(): GalleryCard[] {
  return sampleHomes.map((s) => ({
    id: s.id,
    title: s.title,
    blurb: s.blurb,
    rooms: s.home.rooms.length,
    devices: deviceCount(s.home),
    total: choosePicks(plan(s.home, s.ecosystemId), 1, {}, {}).total,
    ecosystemName: defaultCatalog.ecosystems.find((e) => e.id === s.ecosystemId)?.name ?? s.ecosystemId,
  }));
}

/** A sample as a fresh plan that opens on the plan page; the visitor can edit it freely. */
export function samplePlanData(s: SampleHome): PlanData {
  return { ...newPlanData(), home: s.home, ecosystemId: s.ecosystemId, step: "plan" };
}

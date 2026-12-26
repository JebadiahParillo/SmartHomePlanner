import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import type { PlansStore } from "./plans";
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

export const WHAT_YOU_GET = [
  { title: "Tell us about your home", body: "Pick your rooms and what you want to do, like lights, cameras or leak alerts." },
  { title: "Get a shopping list that works together", body: "Every device is matched to the phone app or voice assistant you already use." },
  { title: "See it in your home", body: "A floor-plan view shows where each device goes, plus a short setup guide." },
];

export const TRUST_POINTS = [
  { title: "No account", body: "Nothing to sign up for. Your plan is saved in this browser, and a share link lets you send it to someone." },
  { title: "Compatibility is checked", body: "Devices are matched on the wireless standards and apps they support. Some product details are still being confirmed, and we mark those." },
  { title: "Prices are labelled", body: "Prices are examples unless a line says otherwise. Check the store before you buy." },
];

export const FAQ = [
  { q: "Is it free?", a: "Yes. There is no account and nothing to pay for." },
  { q: "Do I need to know about smart homes?", a: "No. You choose rooms and goals in plain language, and the plan explains what each device does." },
  { q: "Are the prices real?", a: "Prices start as examples. Where a store price has been found, it shows the seller and the date. Always check the listing before you buy." },
  { q: "Can I install it myself?", a: "Plug-in and stick-on devices, yes. Anything wired into a wall or ceiling is flagged because it may require a licensed electrician." },
  { q: "Where is my plan saved?", a: "Only in this browser on this device. Use the share link to move a plan to another device." },
];

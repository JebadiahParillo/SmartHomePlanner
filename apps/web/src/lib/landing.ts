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
  { title: "Get a shopping list that works together", body: "Devices are matched by wireless standard to the app or voice assistant you pick." },
  { title: "See it in your home", body: "A floor-plan view shows where each device goes, plus a short setup guide." },
];

export const TRUST_POINTS = [
  { title: "No account", body: "Nothing to sign up for. Your plan is saved in this browser, and a share link lets you send it to someone." },
  { title: "Matched on wireless standards", body: "Devices are matched by the standards they use, like Wi-Fi, Zigbee, Z-Wave and Matter. That is not a guarantee: many product details, including Alexa and SmartThings support, are not yet confirmed against the maker's datasheet, so check the maker's page before you buy." },
  { title: "Prices are labelled", body: "Prices are examples unless a line says otherwise. Check the store before you buy." },
];

export const FAQ = [
  { q: "Is it free?", a: "Yes. There is no account and nothing to pay for." },
  { q: "Do I need to know about smart homes?", a: "No. You choose rooms and goals in plain language, and the plan explains what each device does." },
  { q: "Are the prices real?", a: "Prices start as examples. Where a store price has been found, it shows the seller and the date. Always check the listing before you buy." },
  { q: "Can I install it myself?", a: "Plug-in and stick-on devices, yes. Anything wired into a wall or ceiling is flagged because it may require a licensed electrician." },
  { q: "Does it work outside the US?", a: "Not yet. Voltage, plugs, wall boxes and radio bands differ by region, so a product is only offered for a region once its maker says it is sold and safe there. The list above shows what is covered." },
  { q: "Where is my plan saved?", a: "Only in this browser on this device. Use the share link to move a plan to another device. The Privacy button at the top says what the site does and doesn't do with your data." },
];

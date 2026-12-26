import type { PlanResult } from "./types";

type Cap = "light" | "contact" | "motion" | "leak" | "lock" | "thermostat" | "cover";

/** What each device class can do for a routine. A class not listed here takes part in none. */
const CAPS: Record<string, Cap> = {
  "smart-bulb": "light",
  "dimmer-switch": "light",
  "onoff-switch": "light",
  "contact-sensor": "contact",
  "motion-sensor": "motion",
  "leak-sensor": "leak",
  "retrofit-lock": "lock",
  "smart-deadbolt": "lock",
  thermostat: "thermostat",
  "blind-retrofit": "cover",
  "motorized-shade": "cover",
};

interface Recipe {
  id: string;
  title: string;
  why: string;
  /** The trigger: a time or event with no device, or the sensor kind that starts it. */
  when: { text: string; sensor?: Cap };
  /** What it does. Empty means a phone notification. */
  then: { text: string; devices: Cap[] };
}

/** In the order we'd suggest them; the first six the plan can run are returned. */
const RECIPES: Recipe[] = [
  { id: "door-open-alert", title: "Door or window left open alert", why: "Know when something is opened, or left open.",
    when: { text: "a door or window sensor opens", sensor: "contact" }, then: { text: "send a notification to your phone", devices: [] } },
  { id: "lights-at-sunset", title: "Lights on at sunset", why: "The house is never dark when you get home.",
    when: { text: "it is sunset" }, then: { text: "turn the lights on", devices: ["light"] } },
  { id: "night-light", title: "Motion night light", why: "Light the way at night without hunting for a switch.",
    when: { text: "motion is detected after sunset", sensor: "motion" }, then: { text: "turn the lights on low", devices: ["light"] } },
  { id: "leak-alert", title: "Water leak alert", why: "Catch a leak before it becomes damage.",
    when: { text: "a leak sensor detects water", sensor: "leak" }, then: { text: "send a notification to your phone", devices: [] } },
  { id: "away-eco", title: "Save energy when everyone is out", why: "Stop heating or cooling an empty house.",
    when: { text: "everyone has left home" }, then: { text: "set the thermostat to an energy-saving temperature", devices: ["thermostat"] } },
  { id: "goodnight", title: "Goodnight: lock up and lights off", why: "One tap at bedtime instead of a lap of the house.",
    when: { text: "you run the Goodnight routine" }, then: { text: "lock the doors and turn the lights off", devices: ["lock", "light"] } },
  { id: "blinds-at-sunset", title: "Close the blinds at sunset", why: "Privacy and a cooler evening without thinking about it.",
    when: { text: "it is sunset" }, then: { text: "close the blinds", devices: ["cover"] } },
];

export const MAX_ROUTINES = 6;

export interface RoutineDevice {
  slotId: string;
  roomName: string;
  /** The device class, e.g. "Motion sensor". */
  deviceName: string;
  role: "trigger" | "action";
}

export interface Routine {
  id: string;
  title: string;
  why: string;
  devices: RoutineDevice[];
  /** Null when we have not written steps for this ecosystem. */
  steps: string[] | null;
  /** True only once the steps have been followed in the ecosystem's current app. None have yet. */
  stepsChecked: boolean;
}

const names = (ds: RoutineDevice[]) => ds.map((d) => `${d.roomName} ${d.deviceName.toLowerCase()}`).join(", ");

/** Step-by-step setup. Written from how the apps work, not yet followed in the current apps. */
function stepsFor(ecosystemId: string, r: Recipe, trigger: RoutineDevice[], action: RoutineDevice[]): string[] | null {
  const when = r.when.sensor ? `${r.when.text} (${names(trigger)})` : r.when.text;
  const then = action.length ? `${r.then.text} (${names(action)})` : r.then.text;
  switch (ecosystemId) {
    case "home-assistant":
      return [
        "Open Home Assistant and go to Settings, then Automations & scenes.",
        "Choose Create automation, then Create new automation.",
        `Add a trigger so it starts when ${when}.`,
        `Add an action to ${then}.`,
        `Name it "${r.title}" and save.`,
      ];
    case "apple-home":
      return [
        "Open the Home app and tap the Automation tab.",
        "Tap +, then choose what starts it: A Time of Day Occurs, People Arrive or Leave, or A Sensor Detects Something.",
        `Set it to start when ${when}.`,
        `Choose what happens: ${then}.`,
        `Tap Done and name it "${r.title}".`,
      ];
    case "google-home":
      return [
        "Open the Google Home app and tap Automations.",
        "Tap Add, then choose Household routine.",
        `Add a starter so it begins when ${when}.`,
        `Add an action to ${then}.`,
        `Name it "${r.title}" and save.`,
      ];
    default:
      return null;
  }
}

/**
 * Starter routines for a plan: only ones whose every needed device is a slot with a matching product.
 * Steps are drafts until checked in each ecosystem's current app, and `stepsChecked` says so.
 */
export function suggestRoutines(result: PlanResult): Routine[] {
  const usable = new Set(result.offerings.map((o) => o.slotId));
  const byCap = new Map<Cap, RoutineDevice[]>();
  for (const s of result.slots) {
    const cap = s.deviceClass ? CAPS[s.deviceClass] : undefined;
    if (!cap || !usable.has(s.id)) continue;
    const list = byCap.get(cap) ?? [];
    list.push({ slotId: s.id, roomName: s.roomName, deviceName: s.deviceClassName ?? s.needLabel, role: "action" });
    byCap.set(cap, list);
  }
  const out: Routine[] = [];
  for (const r of RECIPES) {
    const trigger = (r.when.sensor ? byCap.get(r.when.sensor) ?? [] : []).map((d) => ({ ...d, role: "trigger" as const }));
    const action = r.then.devices.flatMap((c) => byCap.get(c) ?? []);
    const ok = (!r.when.sensor || trigger.length > 0) && r.then.devices.every((c) => byCap.has(c));
    if (!ok) continue;
    out.push({
      id: r.id,
      title: r.title,
      why: r.why,
      devices: [...trigger, ...action],
      steps: stepsFor(result.ecosystemId, r, trigger, action),
      stepsChecked: false,
    });
    if (out.length === MAX_ROUTINES) break;
  }
  return out;
}

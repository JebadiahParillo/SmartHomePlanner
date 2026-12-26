import type { Home, HomeNeed, InstallType, Room } from "@shp/engine";
import { translate, type Key } from "./i18n";

/** Plain-language goals the first step asks about. */
export type Goal = "lights" | "security" | "comfort" | "safety" | "voice";

export const GOALS: Array<{ id: Goal; title: string; blurb: string }> = [
  { id: "lights", title: "Lights", blurb: "Dim, schedule and switch lights and lamps from your phone" },
  { id: "security", title: "Security", blurb: "Cameras, a video doorbell, smart locks and sensors" },
  { id: "comfort", title: "Comfort & energy", blurb: "Thermostat, blinds, ceiling fans and power use" },
  { id: "safety", title: "Safety", blurb: "Water-leak sensors and smoke/CO alerts" },
  { id: "voice", title: "Voice control", blurb: "Smart speakers and displays you can talk to, some of which also act as your hub" },
];

/** Which goal each need belongs to, and how we describe it to someone new to smart homes. */
export const NEED_COPY: Record<string, { goal: Goal; title: string; blurb: string }> = {
  "dimmable-ceiling-light": { goal: "lights", title: "Dimmable ceiling light", blurb: "Dim and schedule an overhead light" },
  "ceiling-light-onoff": { goal: "lights", title: "Ceiling light (on/off)", blurb: "Turn an overhead light on and off remotely" },
  "lamp-control": { goal: "lights", title: "Lamp or appliance", blurb: "A smart plug for a lamp, fan or coffee maker" },
  "door-window-open": { goal: "security", title: "Door / window sensor", blurb: "Get an alert when it opens" },
  "motion-detection": { goal: "security", title: "Motion sensor", blurb: "Turn lights on or alert you when someone walks by" },
  thermostat: { goal: "comfort", title: "Smart thermostat", blurb: "Replaces your wall thermostat" },
  "door-lock": { goal: "security", title: "Smart lock", blurb: "Lock and unlock from your phone or with a code" },
  "indoor-camera": { goal: "security", title: "Indoor camera", blurb: "Check on pets, kids or an empty house" },
  "outdoor-camera": { goal: "security", title: "Outdoor camera", blurb: "Watch the driveway, yard or side of the house" },
  "video-doorbell": { goal: "security", title: "Video doorbell", blurb: "See and talk to whoever is at the door" },
  "garage-door": { goal: "security", title: "Garage door", blurb: "Open, close and check the garage door from your phone" },
  "leak-detection": { goal: "safety", title: "Water-leak sensor", blurb: "Get an alert before a leak under a sink or by a water heater floods" },
  "smoke-co-alarm": { goal: "safety", title: "Smoke / CO alerts", blurb: "A connected alarm that texts you. Keep the alarms your code requires" },
  "smart-blinds": { goal: "comfort", title: "Motorized blinds", blurb: "Open and close blinds or curtains on a schedule" },
  "ceiling-fan": { goal: "comfort", title: "Ceiling fan", blurb: "Change fan speed from your phone (replaces the wall control)" },
  "voice-speaker": { goal: "voice", title: "Smart speaker", blurb: "Ask for lights, locks and timers out loud. Plugs into the wall" },
  "voice-display": { goal: "voice", title: "Smart display", blurb: "A speaker with a screen for cameras, the doorbell and controls. Plugs into the wall" },
  "alarm-keypad": { goal: "security", title: "Alarm keypad", blurb: "Arm and disarm with a code. Z-Wave, so it needs a hub that supports Z-Wave" },
  "alarm-siren": { goal: "security", title: "Siren", blurb: "Sounds in the home when a sensor trips. Z-Wave, so it needs a hub that supports Z-Wave" },
  "energy-monitoring": { goal: "comfort", title: "Energy monitor", blurb: "See what an appliance, or the whole house, costs to run" },
};

export const NEEDS_IN_ORDER = Object.keys(NEED_COPY);

export interface RoomTemplate {
  id: string;
  name: string;
  /** Suggested starting devices; filtered by the chosen goals when the room is added. */
  needs: Array<{ needId: string; quantity: number }>;
}

export const ROOM_TEMPLATES: RoomTemplate[] = [
  { id: "living", name: "Living room", needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }, { needId: "lamp-control", quantity: 2 }, { needId: "thermostat", quantity: 1 }, { needId: "smart-blinds", quantity: 1 }, { needId: "voice-speaker", quantity: 1 }] },
  { id: "bedroom", name: "Bedroom", needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }, { needId: "lamp-control", quantity: 1 }, { needId: "voice-speaker", quantity: 1 }] },
  { id: "kitchen", name: "Kitchen", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }, { needId: "lamp-control", quantity: 1 }, { needId: "leak-detection", quantity: 1 }, { needId: "voice-display", quantity: 1 }] },
  { id: "bathroom", name: "Bathroom", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }, { needId: "motion-detection", quantity: 1 }, { needId: "leak-detection", quantity: 1 }] },
  { id: "office", name: "Office", needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }, { needId: "lamp-control", quantity: 1 }, { needId: "voice-speaker", quantity: 1 }] },
  { id: "kids", name: "Kids' room", needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }, { needId: "indoor-camera", quantity: 1 }] },
  { id: "laundry", name: "Laundry room", needs: [{ needId: "leak-detection", quantity: 1 }, { needId: "ceiling-light-onoff", quantity: 1 }, { needId: "energy-monitoring", quantity: 1 }] },
  { id: "hallway", name: "Hallway", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }, { needId: "motion-detection", quantity: 1 }, { needId: "smoke-co-alarm", quantity: 1 }] },
  { id: "entry", name: "Front door", needs: [{ needId: "video-doorbell", quantity: 1 }, { needId: "door-lock", quantity: 1 }, { needId: "door-window-open", quantity: 1 }] },
  { id: "garage", name: "Garage", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }, { needId: "door-window-open", quantity: 1 }, { needId: "outdoor-camera", quantity: 1 }, { needId: "garage-door", quantity: 1 }] },
  { id: "security-station", name: "Security station", needs: [{ needId: "alarm-keypad", quantity: 1 }, { needId: "alarm-siren", quantity: 1 }, { needId: "door-window-open", quantity: 2 }] },
  { id: "yard", name: "Yard / outside", needs: [{ needId: "outdoor-camera", quantity: 2 }] },
];

export function uniqueId(name: string, taken: string[]) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";
  let id = base;
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`;
  return id;
}

/** A room made from a template, with only the devices that match the user's goals. */
export function roomFromTemplate(t: RoomTemplate, goals: Goal[], taken: string[], name = t.name): Room {
  const needs: HomeNeed[] = t.needs
    .filter((n) => goals.length === 0 || goals.includes(NEED_COPY[n.needId]?.goal ?? "lights"))
    .map((n) => ({ ...n, ...(n.needId === "lamp-control" ? { installPreference: "temporary" as InstallType } : {}) }));
  return { id: uniqueId(name, taken), name, needs };
}

/** The template a room came from, found by name ("Bedroom 2" is a Bedroom). Custom rooms have none. */
export function templateForRoom(room: { name: string }): RoomTemplate | undefined {
  return ROOM_TEMPLATES.find((t) => room.name === t.name || room.name.startsWith(`${t.name} `));
}

export interface Suggestion {
  needId: string;
  quantity: number;
  on: boolean;
}

/** Every device the room's template suggests, ticked only where the room already has it. */
export function roomSuggestions(room: Room): Suggestion[] {
  const t = templateForRoom(room);
  if (!t) return [];
  return t.needs.map((n) => ({ ...n, on: countOf(room, n.needId) > 0 }));
}

/** Tick or untick one suggestion. Nothing is added to the plan except by this. */
export function toggleSuggestion(room: Room, needId: string): Room {
  const s = roomSuggestions(room).find((x) => x.needId === needId);
  if (!s) return room;
  return setCount(room, needId, s.on ? 0 : s.quantity);
}

/** How many of a need the room has (the wizard keeps one entry per need). */
export function countOf(room: Room, needId: string): number {
  return room.needs.filter((n) => n.needId === needId).reduce((s, n) => s + (n.quantity ?? 1), 0);
}

/** Set a need's count in a room; 0 removes it. Keeps the first entry's options (3-way etc.). */
export function setCount(room: Room, needId: string, count: number): Room {
  const first = room.needs.find((n) => n.needId === needId);
  const others = room.needs.filter((n) => n.needId !== needId);
  if (count <= 0) return { ...room, needs: others };
  const entry: HomeNeed = first
    ? { ...first, quantity: count }
    : { needId, quantity: count, ...(needId === "lamp-control" ? { installPreference: "temporary" as InstallType } : {}) };
  // Keep the original position when updating, append when new.
  if (!first) return { ...room, needs: [...room.needs, entry] };
  const idx = room.needs.indexOf(first);
  const kept = room.needs.filter((n, i) => n.needId !== needId || i === idx);
  return { ...room, needs: kept.map((n) => (n === first ? entry : n)) };
}

export const LIGHT_NEEDS = ["dimmable-ceiling-light", "ceiling-light-onoff"];

/** Does this room end up with a wired-in light switch (so wiring questions matter)? */
export function hasWiredSwitch(room: Room, home: Home): boolean {
  const pref = room.installPreference ?? home.defaults.installPreference;
  return room.needs.some((n) => LIGHT_NEEDS.includes(n.needId) && (n.installPreference ?? pref) === "permanent");
}

export function deviceCount(home: Home): number {
  return home.rooms.reduce((s, r) => s + r.needs.reduce((t, n) => t + (n.quantity ?? 1), 0), 0);
}

export const STEPS = [
  { id: "start", title: "Start" },
  { id: "rooms", title: "Rooms" },
  { id: "devices", title: "Devices" },
  { id: "plan", title: "Your plan" },
] as const;
export type StepId = (typeof STEPS)[number]["id"];

/** "Step 3 of 4 · Devices": the phone header's place marker, since step names are hidden there. */
export function stepLabel(id: StepId): string {
  const i = STEPS.findIndex((s) => s.id === id);
  return `Step ${i + 1} of ${STEPS.length} · ${STEPS[i]!.title}`;
}

/** Why the user can't continue from a step yet (null = ok). */
export function blockerFor(step: StepId, home: Home): string | null {
  const key = blockerKey(step, home);
  return key ? translate("en", key) : null;
}

/** The same check, as a text key so the screen can show it in the chosen language. */
export function blockerKey(step: StepId, home: Home): Key | null {
  if (step === "rooms" && home.rooms.length === 0) return "blocker.rooms";
  if (step === "devices" && deviceCount(home) === 0) return "blocker.devices";
  return null;
}

export const emptyHome = (install: InstallType = "temporary"): Home => ({
  name: "My home",
  defaults: { installPreference: install, hasNeutral: "unknown" },
  rooms: [],
});

/** Cameras and doorbells often need a paid plan to keep video; we never fold that into the total. */
export const SUBSCRIPTION_NEEDS = new Set(["indoor-camera", "outdoor-camera", "video-doorbell"]);

export interface Kit {
  id: string;
  title: string;
  blurb: string;
  install: InstallType;
  goals: Goal[];
  rooms: string[];
}

/** Starter kits: a full plan in one tap that the user can then edit. */
export const KITS: Kit[] = [
  { id: "renter", title: "Renter starter", blurb: "Plug-in lights and a doorbell. No tools, nothing to undo when you move.", install: "temporary", goals: ["lights", "security"], rooms: ["living", "bedroom", "entry"] },
  { id: "lights", title: "Smart lighting", blurb: "Dimmable lights and smart plugs in the main rooms.", install: "temporary", goals: ["lights"], rooms: ["living", "bedroom", "kitchen", "office"] },
  { id: "security", title: "Security basics", blurb: "Doorbell, lock, sensors and cameras for the outside.", install: "temporary", goals: ["security"], rooms: ["entry", "garage", "yard", "hallway"] },
  { id: "whole", title: "Whole home", blurb: "Lights, security and a thermostat across the house. Some wiring.", install: "permanent", goals: ["lights", "security", "comfort"], rooms: ["living", "kitchen", "bedroom", "bedroom", "entry", "garage"] },
  { id: "aging-in-place", title: "Aging in place", blurb: "Motion-lit hallway and bathroom, smoke/CO and leak alerts, and a lock and doorbell. No wiring.", install: "temporary", goals: ["lights", "security", "safety"], rooms: ["bedroom", "bathroom", "hallway", "kitchen", "entry"] },
  { id: "voice-first", title: "Voice and large controls", blurb: "Lights, plugs, blinds, thermostat and a lock you can run by voice assistant. Plug-in, no wiring.", install: "temporary", goals: ["lights", "comfort", "security"], rooms: ["living", "bedroom", "bathroom", "entry"] },
  { id: "pets-and-kids", title: "Pets and kids", blurb: "A camera in the kids' room, door sensors, leak alerts and a lock, so you know when a door opens.", install: "temporary", goals: ["lights", "security", "safety"], rooms: ["kids", "living", "kitchen", "entry", "yard"] },
  { id: "security-first", title: "Security first", blurb: "Doorbell, lock, cameras and sensors, plus smoke/CO and leak alerts.", install: "temporary", goals: ["security", "safety"], rooms: ["entry", "garage", "yard", "hallway", "kitchen", "laundry"] },
];

export function homeFromKit(kit: Kit, owned?: Home["owned"]): Home {
  const home = emptyHome(kit.install);
  if (owned) home.owned = owned;
  for (const tid of kit.rooms) {
    const t = ROOM_TEMPLATES.find((x) => x.id === tid);
    if (!t) continue;
    const taken = home.rooms.map((r) => r.id);
    const sameType = home.rooms.filter((r) => r.name.startsWith(t.name)).length;
    home.rooms.push(roomFromTemplate(t, kit.goals, taken, sameType ? `${t.name} ${sameType + 1}` : t.name));
  }
  return home;
}

/** Next free name for another room of this type: "Bedroom", "Bedroom 2", ... */
export function nextRoomName(t: RoomTemplate, rooms: Array<{ name: string }>): string {
  const names = new Set(rooms.map((r) => r.name));
  if (!names.has(t.name)) return t.name;
  for (let i = 2; ; i++) if (!names.has(`${t.name} ${i}`)) return `${t.name} ${i}`;
}

export type Housing = "rent" | "own";

export const LEASE_REMINDER =
  "Check your lease before you drill, replace a switch or change a doorbell. Plug-in and stick-on devices are the safe default.";

/** Pick rent or own. Renters start with no wiring, owners with wiring. Rooms are left as they are. */
export function setHousing(home: Home, housing: Housing): Home {
  return { ...home, defaults: { ...home.defaults, housing, installPreference: housing === "rent" ? "temporary" : "permanent" } };
}

/** An owner's answer to "comfortable with wiring?". */
export function setWiringOk(home: Home, ok: boolean): Home {
  return { ...home, defaults: { ...home.defaults, installPreference: ok ? "permanent" : "temporary" } };
}

export function leaseReminderFor(home: Home): string | null {
  return home.defaults.housing === "rent" ? LEASE_REMINDER : null;
}

/** "Swap back to wired" for one room. */
export function swapToWired(home: Home, roomId: string): Home {
  return { ...home, rooms: home.rooms.map((r) => (r.id === roomId ? { ...r, installPreference: "permanent" as InstallType } : r)) };
}

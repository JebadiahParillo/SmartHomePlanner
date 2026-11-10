import {
  Activity,
  Apple,
  BellRing,
  Cctv,
  Webcam,
  Globe,
  House,
  DoorOpen,
  Lamp,
  LampCeiling,
  Lightbulb,
  Lock,
  Plug,
  Thermometer,
  type LucideIcon,
} from "lucide-react";

export const needIcon: Record<string, LucideIcon> = {
  "dimmable-ceiling-light": Lightbulb,
  "ceiling-light-onoff": LampCeiling,
  "lamp-control": Plug,
  "door-window-open": DoorOpen,
  "motion-detection": Activity,
  thermostat: Thermometer,
  "door-lock": Lock,
  "indoor-camera": Webcam,
  "outdoor-camera": Cctv,
  "video-doorbell": BellRing,
};

export const iconForNeed = (id: string): LucideIcon => needIcon[id] ?? Lamp;

export const ecosystemStyle: Record<string, { icon: LucideIcon; hue: string; blurb: string }> = {
  "home-assistant": { icon: House, hue: "bg-sky-500 text-white", blurb: "Local control, most protocols with USB sticks" },
  "apple-home": { icon: Apple, hue: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900", blurb: "Matter & Thread via a HomePod or Apple TV" },
  "google-home": { icon: Globe, hue: "bg-emerald-500 text-white", blurb: "Wi-Fi integrations; Matter via a Nest hub" },
};

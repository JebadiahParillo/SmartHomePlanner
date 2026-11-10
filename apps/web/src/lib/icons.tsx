import {
  Activity,
  BellRing,
  Cctv,
  Webcam,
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

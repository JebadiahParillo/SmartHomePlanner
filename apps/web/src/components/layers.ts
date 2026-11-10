import { Cable, Lightbulb, Plug, Radio as RadioIcon, ShieldCheck, Thermometer } from "lucide-react";
import type { Layer } from "../lib/layout";

export const LAYERS: Array<{ id: Layer | "links"; label: string; icon: typeof Lightbulb; color: string }> = [
  { id: "lights", label: "Lights", icon: Lightbulb, color: "text-amber-500" },
  { id: "power", label: "Power", icon: Plug, color: "text-sky-500" },
  { id: "sensors", label: "Sensors", icon: RadioIcon, color: "text-violet-500" },
  { id: "security", label: "Security", icon: ShieldCheck, color: "text-rose-500" },
  { id: "climate", label: "Climate", icon: Thermometer, color: "text-orange-500" },
  { id: "links", label: "Hub links", icon: Cable, color: "text-accent" },
];

export const layerColor = Object.fromEntries(LAYERS.map((l) => [l.id, l.color])) as Record<Layer | "links", string>;

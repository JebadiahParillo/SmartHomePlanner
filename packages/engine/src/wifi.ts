import { z } from "zod";
import rules from "../../../data/wifi-rules.json";
import { defaultCatalog } from "./catalog";
import { Fact, type MeshFact } from "./mesh";
import type { Catalog, ProtocolId } from "./schema";
import type { PlanResult } from "./types";

const WifiRules = z
  .object({ wifiDevicesWatch: Fact, wifiDevicesHigh: Fact, camerasWatch: Fact })
  .refine((r) => r.wifiDevicesWatch.value < r.wifiDevicesHigh.value, { message: "watch threshold must be below the high threshold" });
export type WifiRules = z.infer<typeof WifiRules>;

export const parseWifiRules = (raw: unknown): WifiRules => WifiRules.parse(raw);
export const wifiRules: WifiRules = parseWifiRules(rules);

const WIFI: ProtocolId[] = ["wifi", "matter-wifi", "homekit-wifi"];
const MESH: ProtocolId[] = ["thread", "zigbee", "zwave"];
const CAMERA_CLASSES = ["indoor-camera", "outdoor-camera", "video-doorbell"];

export type WifiLevel = "ok" | "watch" | "high";

export interface WifiAdvice {
  /** Devices (by quantity) in the recommended picks that join your Wi-Fi. */
  wifiDevices: number;
  /** Of those, cameras and video doorbells. */
  cameras: number;
  level: WifiLevel;
  reasons: string[];
  /** Device kinds where the catalog lists a product on Thread, Zigbee or Z-Wave, which puts less on the router. */
  lessLoad: string[];
  thresholds: { watch: MeshFact; high: MeshFact; cameras: MeshFact };
  disclaimer: string;
}

export const WIFI_DISCLAIMER =
  "This is guidance from rules of thumb, not a test of your network. Router model and age, walls and neighbours' Wi-Fi change what works. If you don't know your router, a recent one from the last few years is a safer bet, and many cheap devices only use the 2.4 GHz band.";

/** How hard the plan leans on the home router. Null when no recommended device uses Wi-Fi. */
export function wifiAdvice(result: PlanResult, catalog: Catalog = defaultCatalog, r: WifiRules = wifiRules): WifiAdvice | null {
  const slotById = new Map(result.slots.map((s) => [s.id, s]));
  let wifiDevices = 0;
  let cameras = 0;
  const kinds = new Map<string, string>();
  for (const o of result.offerings) {
    if (!o.recommended || !WIFI.includes(o.protocolUsed)) continue;
    const slot = slotById.get(o.slotId);
    if (!slot) continue;
    wifiDevices += slot.quantity;
    if (slot.deviceClass && CAMERA_CLASSES.includes(slot.deviceClass)) cameras += slot.quantity;
    if (slot.deviceClass) kinds.set(slot.deviceClass, slot.deviceClassName ?? slot.deviceClass);
  }
  if (!wifiDevices) return null;

  const reasons: string[] = [];
  let level: WifiLevel = "ok";
  if (wifiDevices >= r.wifiDevicesHigh.value) {
    level = "high";
    reasons.push(`${wifiDevices} Wi-Fi devices is a lot for one home router (about ${r.wifiDevicesHigh.value} or more, a rule of thumb). Consider a better router or a mesh Wi-Fi system.`);
  } else if (wifiDevices >= r.wifiDevicesWatch.value) {
    level = "watch";
    reasons.push(`${wifiDevices} Wi-Fi devices may stretch a basic router (about ${r.wifiDevicesWatch.value} or more, a rule of thumb). Check your router can take them, or lean on Thread, Zigbee or Z-Wave where you can.`);
  }
  if (cameras >= r.camerasWatch.value) {
    if (level === "ok") level = "watch";
    reasons.push(`${cameras} cameras or video doorbells stream steadily, which loads Wi-Fi more than small sensors do. Check the 2.4 GHz band reaches each one, and consider a mesh Wi-Fi system.`);
  }

  const lessLoad = [...kinds]
    .filter(([cls]) => catalog.products.some((p) => !p.discontinued && p.deviceClass === cls && p.requiresBridge === null && p.protocols.some((x) => MESH.includes(x))))
    .map(([, name]) => name);

  return { wifiDevices, cameras, level, reasons, lessLoad, thresholds: { watch: r.wifiDevicesWatch, high: r.wifiDevicesHigh, cameras: r.camerasWatch }, disclaimer: WIFI_DISCLAIMER };
}

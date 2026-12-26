import type { WifiAdvice } from "@shp/engine";

/** A few words for the closed section's heading. Empty when the load looks fine, so the default view stays quiet. */
export function wifiSummary(a: WifiAdvice | null): string {
  if (!a || a.level === "ok") return "";
  return a.level === "high" ? "worth a closer look" : "check your router";
}

/** Lines for the copied list. Empty when no recommended device uses Wi-Fi. */
export function wifiLines(a: WifiAdvice | null): string[] {
  if (!a) return [];
  const lines = [`Wi-Fi check (approximate): ${a.wifiDevices} Wi-Fi device${a.wifiDevices === 1 ? "" : "s"}, ${a.cameras} camera${a.cameras === 1 ? "" : "s"} or doorbell${a.cameras === 1 ? "" : "s"}.`];
  for (const r of a.reasons) lines.push(`  - ${r}`);
  if (a.lessLoad.length) lines.push(`  - Less router load: the catalog has Thread, Zigbee or Z-Wave versions for ${a.lessLoad.join(", ").toLowerCase()}.`);
  lines.push(`  ${a.disclaimer}`);
  return lines;
}

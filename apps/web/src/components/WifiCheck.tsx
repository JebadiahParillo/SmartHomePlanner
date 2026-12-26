import { useMemo } from "react";
import { wifiAdvice, type PlanResult } from "@shp/engine";
import { sourceLabel } from "../lib/meshText";
import { wifiSummary } from "../lib/wifiText";

/** Counts the plan's Wi-Fi devices against rule-of-thumb limits. Collapsed by default. */
export function WifiCheck({ result }: { result: PlanResult }) {
  const a = useMemo(() => wifiAdvice(result), [result]);
  if (!a) return null;
  const note = wifiSummary(a);
  return (
    <details className="space-y-2 print:hidden" data-testid="wifi-check">
      <summary className="cursor-pointer text-lg font-semibold">
        Wi-Fi check{note && <span className="ml-2 text-sm font-normal text-muted">{note}</span>}
      </summary>
      <p className="text-sm">
        {a.wifiDevices} device{a.wifiDevices === 1 ? "" : "s"} in this plan join your Wi-Fi, {a.cameras} of them cameras or video doorbells.
      </p>
      {a.reasons.length === 0 && <p className="text-sm">That is under the limits we use, so a recent home router should cope.</p>}
      {a.reasons.map((r) => (
        <p key={r} className="text-sm">{r}</p>
      ))}
      {a.lessLoad.length > 0 && (
        <p className="text-sm">
          To put less on the router, the catalog has Thread, Zigbee or Z-Wave versions for: {a.lessLoad.join(", ").toLowerCase()}. Those need a hub or border router that suits your app.
        </p>
      )}
      <p className="text-xs text-muted">
        Limits: {a.thresholds.watch.value} Wi-Fi devices to check ({sourceLabel(a.thresholds.watch)}), {a.thresholds.high.value} to consider a better router ({sourceLabel(a.thresholds.high)}), {a.thresholds.cameras.value} cameras ({sourceLabel(a.thresholds.cameras)}).
      </p>
      <p className="text-xs text-muted">{a.disclaimer}</p>
    </details>
  );
}

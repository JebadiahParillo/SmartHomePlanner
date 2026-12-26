import { useMemo } from "react";
import { SECURITY_DISCLAIMER, type PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { securityFor, supportLabel } from "../lib/securityText";

/** Sensors, keypads, sirens and monitoring facts for a security-minded plan. Collapsed by default. */
export function SecurityPanel({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const s = useMemo(() => securityFor(result, summary), [result, summary]);
  if (!s) return null;
  const c = s.counts;
  return (
    <details className="space-y-2 print:hidden" data-testid="security-panel">
      <summary className="cursor-pointer text-lg font-semibold">
        Security parts
        <span className="ml-2 text-sm font-normal text-muted">
          {c.entrySensors} sensor{c.entrySensors === 1 ? "" : "s"}, {c.keypads} keypad{c.keypads === 1 ? "" : "s"}, {c.sirens} siren{c.sirens === 1 ? "" : "s"}, {c.cameras} camera{c.cameras === 1 ? "" : "s"}
        </span>
      </summary>
      <p className="rounded-2xl border border-border bg-surface p-3 text-sm">{SECURITY_DISCLAIMER}</p>
      {s.gaps.length > 0 && (
        <ul className="list-disc pl-5 text-sm">
          {s.gaps.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      )}
      <h3 className="text-sm font-semibold">Monitoring plans</h3>
      <p className="text-sm text-muted">{s.monitoringNote}</p>
      {s.monitoring.map((m) => (
        <div key={m.planId} className="rounded-2xl border border-border bg-surface p-3 text-sm">
          <p className="font-medium">
            {m.brand} {m.name}: ${m.monthly} a month <span className="font-normal text-muted">(ongoing, not in the total)</span>
          </p>
          <p className="text-xs text-muted">
            From <a className="underline" href={m.source}>the maker&apos;s page</a>, checked {m.checked}.
          </p>
          <ul className="mt-1">
            {m.cameras.map((cam) => (
              <li key={cam.productId}>{cam.name}: {supportLabel(cam.support)}</li>
            ))}
          </ul>
          <p className="text-xs text-muted">Sensors, keypads and sirens: not checked against this plan.</p>
        </div>
      ))}
    </details>
  );
}

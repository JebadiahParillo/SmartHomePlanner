import { useMemo, useState } from "react";
import type { CameraQuality, PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { QUALITIES, cameraAlternatives, cameraPlan, recordingLabel } from "../lib/cameraText";

const CLOUD = { none: "No subscription", optional: "Subscription optional", required: "Subscription required", unknown: "Subscription not checked" } as const;

/** Camera storage and upload load. Collapsed by default; every number is an estimate and says so. */
export function CameraStorage({ result, summary, onPick }: { result: PlanResult; summary: PickSummary; onPick: (slotId: string, productId: string) => void }) {
  const [quality, setQuality] = useState<CameraQuality>("1080p");
  const [speed, setSpeed] = useState("");
  const mbps = Number(speed) > 0 ? Number(speed) : undefined;
  const c = useMemo(() => cameraPlan(result, summary, quality, mbps), [result, summary, quality, mbps]);
  const alts = useMemo(() => cameraAlternatives(result, summary), [result, summary]);
  if (!c) return null;
  return (
    <details className="space-y-2 print:hidden" data-testid="camera-storage">
      <summary className="cursor-pointer text-lg font-semibold">
        Camera storage and bandwidth
        <span className="ml-2 text-sm font-normal text-muted">
          {c.cameras} camera{c.cameras === 1 ? "" : "s"}, up to {c.uploadMbps} Mbps upload
        </span>
      </summary>
      <p className="text-sm text-muted">
        An estimate from one assumed stream rate, not a measurement. Your cameras may use more or less. Motion-only recording uses less than the nonstop figure.
      </p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Video quality
          <select value={quality} onChange={(e) => setQuality(e.target.value as CameraQuality)} className="rounded-[var(--radius)] border border-border bg-background px-2 py-1">
            {QUALITIES.map((q) => (
              <option key={q.id} value={q.id}>{q.label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Your upload speed (Mbps, optional)
          <input type="number" min={0} inputMode="decimal" value={speed} onChange={(e) => setSpeed(e.target.value)} className="w-20 rounded-[var(--radius)] border border-border bg-background px-2 py-1" />
        </label>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        <li className="rounded-2xl border border-border bg-surface p-3 text-sm">
          <strong className="block text-lg tabular-nums">{c.uploadMbps} Mbps</strong>
          upload if all {c.cameras} stream at once
        </li>
        <li className="rounded-2xl border border-border bg-surface p-3 text-sm">
          <strong className="block text-lg tabular-nums">{c.gbPerDayEach} GB a day</strong>
          per camera, recording nonstop ({c.gbPerDayTotal} GB for all)
        </li>
        <li className="rounded-2xl border border-border bg-surface p-3 text-sm" aria-live="polite">
          {c.upload ? (
            <>
              <strong className="block text-lg">{c.upload.fits ? "Fits" : "Too much"}</strong>
              {c.upload.needed} Mbps needed against {c.upload.allowed} Mbps allowed ({Math.round(c.upload.headroom.value * 100)}% of your speed)
            </>
          ) : (
            <>
              <strong className="block text-lg">Add your speed</strong>
              to compare against your internet upload
            </>
          )}
        </li>
      </ul>
      <p className="text-xs text-muted">
        Assumed {c.assumption.value} Mbps per camera at {c.qualityLabel}. {c.assumption.basis === "spec" ? "From a spec." : "Rule of thumb, no source."} {c.assumption.note}
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface text-sm">
        {c.rows.map((r) => (
          <li key={r.slotId} className="space-y-0.5 p-3">
            <p className="font-medium">
              {r.quantity > 1 ? `${r.quantity} × ` : ""}{r.name} <span className="font-normal text-muted">· {r.roomName}</span>
            </p>
            <p className="text-muted">Keeps video: {recordingLabel(r.recording)}</p>
            <p className="text-muted">
              {CLOUD[r.cloudRecording]}
              {r.subscriptionNote ? `. ${r.subscriptionNote}` : ""}. An ongoing cost, not in the total.
            </p>
          </li>
        ))}
      </ul>
      {c.unchecked > 0 && <p className="text-xs text-muted">{c.unchecked} of {c.cameras} cameras have storage options we haven&apos;t checked against the maker&apos;s page. Check before you buy.</p>}
      {alts.length > 0 && (
        <div className="text-sm">
          <h3 className="font-semibold">Local-first alternatives</h3>
          <ul className="list-disc pl-5">
            {alts.map((a) => (
              <li key={a.slotId}>
                {a.to} instead of {a.from}{" "}
                <button type="button" className="btn-soft" onClick={() => onPick(a.slotId, a.toProductId)}>Use it</button>
                <span className="block text-xs text-muted">Likely works without the maker&apos;s cloud (inferred from its wireless standard, not checked). The one-time total may change.</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}

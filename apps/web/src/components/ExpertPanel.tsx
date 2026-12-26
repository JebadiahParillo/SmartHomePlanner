import { useMemo, useState } from "react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { expertRows, meshNotes, protocolCounts, type Bans } from "../lib/expert";
import { money } from "./controls";

/** Expert view: the plan as a table, with radio counts, mesh notes, and pin / exclude controls. Data comes from the catalog. */
export function ExpertPanel({
  result,
  summary,
  bans,
  onBan,
  onPin,
}: {
  result: PlanResult;
  summary: PickSummary;
  bans: Bans;
  onBan: (kind: keyof Bans, value: string) => void;
  onPin: (productId: string) => void;
}) {
  const rows = useMemo(() => expertRows(result, summary), [result, summary]);
  const counts = useMemo(() => protocolCounts(rows), [rows]);
  const notes = useMemo(() => meshNotes(rows), [rows]);
  const [filter, setFilter] = useState<string>("all");
  const [group, setGroup] = useState(false);
  const shown = rows
    .filter((r) => filter === "all" || r.protocol === filter)
    .sort((a, b) => (group ? a.protocolName.localeCompare(b.protocolName) : 0));
  const banned = [...bans.brands.map((v) => ["brands", v] as const), ...bans.products.map((v) => ["products", v] as const)];

  return (
    <section aria-label="Expert view" className="space-y-3 rounded-2xl border border-border bg-surface p-4 print:hidden">
      <h2 className="text-lg font-semibold">Expert view</h2>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by radio">
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")} className="btn-soft">
          All ({rows.reduce((n, r) => n + r.quantity, 0)})
        </button>
        {counts.map((c) => (
          <button key={c.protocol} type="button" aria-pressed={filter === c.protocol} onClick={() => setFilter(c.protocol)} className="btn-soft">
            {c.name} ({c.devices})
          </button>
        ))}
        <label className="ml-auto flex items-center gap-1.5 text-sm text-muted">
          <input type="checkbox" checked={group} onChange={(e) => setGroup(e.target.checked)} /> Group by radio
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="py-1 pr-3">Room</th>
              <th className="pr-3">Product</th>
              <th className="pr-3">Radio</th>
              <th className="pr-3">Hub</th>
              <th className="pr-3">Control</th>
              <th className="pr-3">Matter</th>
              <th className="pr-3">Power</th>
              <th className="pr-3 text-right">Qty</th>
              <th className="pr-3 text-right">Total</th>
              <th>Pin / exclude</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.slotId} className="border-b border-border/50 align-top">
                <td className="py-1 pr-3">
                  {r.room}
                  <div className="text-xs text-muted">{r.need}</div>
                </td>
                <td className="pr-3">
                  {r.name}
                  <div className="text-xs text-muted">{r.brand}</div>
                </td>
                <td className="pr-3">{r.protocolName}</td>
                <td className="pr-3">{r.hub ?? "None"}</td>
                <td className="pr-3">{r.localControl}</td>
                <td className="pr-3">{r.matter ? "Yes" : "No"}</td>
                <td className="pr-3">{r.power}</td>
                <td className="pr-3 text-right">{r.quantity}</td>
                <td className="pr-3 text-right">{money(r.lineTotal)}</td>
                <td className="space-x-1 whitespace-nowrap">
                  <button type="button" className="btn-soft" onClick={() => onPin(r.productId)} aria-label={`Pin ${r.name} everywhere it fits`}>
                    Pin
                  </button>
                  <button type="button" className="btn-soft" onClick={() => onBan("products", r.productId)} aria-label={`Exclude ${r.name}`}>
                    Exclude
                  </button>
                  <button type="button" className="btn-soft" onClick={() => onBan("brands", r.brand)} aria-label={`Exclude brand ${r.brand}`}>
                    Exclude {r.brand}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        "Local by design" means the radio (Zigbee, Z-Wave, Thread) is controlled locally by its hub; "Not recorded" means the catalog has no maker-checked entry yet. The catalog does not record Matter versions.
      </p>

      {notes.length > 0 && (
        <div className="space-y-1">
          <h3 className="font-medium">Mesh notes</h3>
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {banned.length > 0 && (
        <div className="space-y-1">
          <h3 className="font-medium">Excluded from your plans</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {banned.map(([kind, v]) => (
              <li key={kind + v}>
                <button type="button" className="btn-soft" onClick={() => onBan(kind, v)} aria-label={`Allow ${v} again`}>
                  {v} ✕
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted">Kept on this device only. Share links don't carry exclusions.</p>
        </div>
      )}
    </section>
  );
}

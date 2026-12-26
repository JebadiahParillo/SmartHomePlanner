import { useState } from "react";
import { Cpu } from "lucide-react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { FIRMWARE_RULE, matterDetail, matterView } from "../lib/matterCheck";

/** "Matter and firmware": collapsed by default. Statuses come only from a maker's page with a date; everything else is labelled unverified. */
export function MatterPanel({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const [open, setOpen] = useState(false);
  const v = matterView(result, summary);
  if (!v.rows.length) return null;
  const unverified = v.rows.filter((r) => r.status === "claimed").length;
  return (
    <section aria-label="Matter and firmware" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3 print:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-soft">
          <Cpu size={16} /> {open ? "Hide Matter and firmware" : "Matter and firmware"}
        </button>
        {!open && unverified > 0 && <span className="text-sm text-muted">{unverified} pick{unverified === 1 ? "" : "s"} claim Matter; none are checked with the maker yet.</span>}
      </div>
      {open && (
        <div className="title-block space-y-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Matter and firmware</h2>
          <p className="text-sm text-muted">
            Nothing here is in the one-time total. A status counts as checked only when it says &ldquo;checked&rdquo; with a date from the maker&apos;s page. We list no Matter version unless the maker states one.
          </p>
          <p className="text-sm"><strong>Before pairing:</strong> {FIRMWARE_RULE}</p>
          {v.groups.map((g) => (
            <div key={g.status} className="space-y-1">
              <h3 className="font-semibold">{g.title}</h3>
              <ul className="space-y-0.5 text-sm text-muted">
                {g.rows.map((r) => (
                  <li key={r.slotId}>
                    {r.quantity > 1 ? `${r.quantity} × ` : ""}{r.productName} · {r.roomName} <em>({matterDetail(r)})</em>
                    {r.source && <> <a className="underline" href={r.source} target="_blank" rel="noreferrer">maker&apos;s page</a></>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

import { Cpu } from "lucide-react";
import { Collapsible } from "./Collapsible";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { FIRMWARE_RULE, matterDetail, matterView } from "../lib/matterCheck";

/** "Matter and firmware": collapsed by default. Statuses come only from a maker's page with a date; everything else is labelled unverified. */
export function MatterPanel({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const v = matterView(result, summary);
  if (!v.rows.length) return null;
  const unverified = v.rows.filter((r) => r.status === "claimed").length;
  return (
    <Collapsible
      title="Matter and firmware"
      hint={unverified > 0 ? `${unverified} pick${unverified === 1 ? "" : "s"} claim Matter; none are checked with the maker yet.` : undefined}
      icon={<Cpu size={18} />}
    >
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
    </Collapsible>
  );
}

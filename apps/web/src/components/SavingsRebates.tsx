import { useEffect, useState } from "react";
import { PiggyBank } from "lucide-react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { load, save } from "../lib/storage";
import { eligiblePrograms, finderUrl, isZip, netOfRebates, type EnteredRebates } from "../lib/savings";
import { money } from "./controls";

const ZIP_KEY = "shp.rebate-zip";
const ENTERED_KEY = "shp.rebates-entered";

/** Where rebates might be, and a net-of-rebate line that only counts amounts the person typed in from the program's own page. */
export function SavingsRebates({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const [open, setOpen] = useState(false);
  const [zip, setZip] = useState(() => load<string>(ZIP_KEY, ""));
  const [entered, setEntered] = useState<EnteredRebates>(() => load<EnteredRebates>(ENTERED_KEY, {}));
  useEffect(() => void save(ZIP_KEY, zip), [zip]);
  useEffect(() => void save(ENTERED_KEY, entered), [entered]);
  const rows = eligiblePrograms(result, summary);
  if (!rows.length) return null;
  const net = netOfRebates(result, summary, entered);
  const setAmount = (id: string, raw: string) =>
    setEntered((e) => {
      const { [id]: _drop, ...rest } = e;
      const n = Number(raw);
      return raw.trim() && Number.isFinite(n) && n > 0 ? { ...rest, [id]: { perDevice: n, on: new Date().toISOString().slice(0, 10) } } : rest;
    });
  return (
    <section aria-label="Energy savings and rebates" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3 print:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-soft">
          <PiggyBank size={16} /> {open ? "Hide rebates" : "Look for rebates"}
        </button>
        {!open && <span className="text-sm text-muted">Optional. Utility and ENERGY STAR rebate pages for the devices in this plan.</span>}
      </div>
      {open && (
        <div className="title-block space-y-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Energy savings and rebates</h2>
          <p className="text-sm text-muted">
            We don&apos;t list rebate amounts: they change and depend on your utility, so any we showed could be out of date. Open a page below, and if it offers a rebate you
            can type the amount in to see a total after rebates. That line is separate from the one-time total above, and the total above never changes.
          </p>
          <label className="block text-sm">
            ZIP code (optional)
            <input
              inputMode="numeric"
              maxLength={5}
              value={zip}
              onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))}
              className="ml-2 w-24 rounded-xl border border-border bg-surface px-2 py-1"
              aria-describedby="zip-note"
            />
          </label>
          <p id="zip-note" className="text-xs text-muted">
            Stays in this browser, not in share links or exports. It is only sent to a rebate site if you open one of its links and that link takes a ZIP; otherwise enter it there yourself.
          </p>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {rows.map(({ program, devices }) => (
              <li key={program.id} className="space-y-1 p-3 text-sm">
                <p className="font-medium">
                  <a href={finderUrl(program, zip)} target="_blank" rel="noreferrer" className="text-accent underline">{program.name}</a>{" "}
                  <span className="font-normal text-muted">· may cover {devices} of your devices</span>
                </p>
                <p className="text-muted">
                  {program.claim} {program.checked ? `Link checked ${program.checked}.` : "Link not checked yet: confirm it before relying on it."}
                </p>
                <label className="block text-muted">
                  Rebate per device you found, $
                  <input
                    inputMode="decimal"
                    defaultValue={entered[program.id]?.perDevice ?? ""}
                    onChange={(e) => setAmount(program.id, e.target.value)}
                    className="ml-2 w-20 rounded-xl border border-border bg-surface px-2 py-1 text-fg"
                    aria-label={`Rebate per device from ${program.name}`}
                  />
                </label>
              </li>
            ))}
          </ul>
          {net ? (
            <div className="rounded-2xl border border-border bg-surface p-3 text-sm" aria-live="polite">
              <p>
                After the rebates you entered: <strong className="tabular-nums">{money(net.net)}</strong>{" "}
                <span className="text-muted">(one-time total {money(summary.total)} minus {money(net.rebates)})</span>
              </p>
              <ul className="mt-1 text-muted">
                {net.lines.map((l) => (
                  <li key={l.program.id}>
                    {money(l.amount)} from {l.program.name} for {l.devices} device{l.devices > 1 ? "s" : ""}, entered by you on {l.on}. Not checked by us; rebates have deadlines and limits.
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted">No rebate entered, so there is no after-rebate total.</p>
          )}
        </div>
      )}
    </section>
  );
}

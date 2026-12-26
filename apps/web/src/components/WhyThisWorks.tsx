import { useState } from "react";
import { AlertTriangle, ArrowDown, ArrowRight, Check, Info } from "lucide-react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { Plain } from "./Plain";
import { buildTrail } from "../lib/trail";

const box = "rounded-xl border-2 border-border bg-surface px-3 py-2";

/** The optional "Why this works" view: follow any device back to the app, with the checks behind each link. */
export function WhyThisWorks({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState(false);
  const trail = buildTrail(result, summary);
  if (!trail.branches.length) return null;
  const Arrow = () => (
    <>
      <ArrowRight size={18} className="hidden shrink-0 self-center text-accent md:block print:hidden" aria-hidden />
      <ArrowDown size={18} className="mx-auto text-accent md:hidden print:block" aria-hidden />
    </>
  );
  return (
    <section aria-label="Why this works" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3 print:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-soft">
          <Info size={16} /> {open ? "Hide why this works" : "Why this works"}
        </button>
        {!open && <span className="text-sm text-muted">See how each device connects back to {trail.app}.</span>}
      </div>
      {open && (
        <div className="title-block space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg font-semibold">Why this plan works</h2>
            <p className="text-sm text-muted">Follow any device back to {trail.app}.</p>
            <label className="ml-auto flex items-center gap-2 text-sm print:hidden">
              <input type="checkbox" checked={rules} onChange={(e) => setRules(e.target.checked)} />
              Show the rules
            </label>
          </div>

          <ul className="space-y-3">
            {trail.branches.map((b) => (
              <li key={b.key} className="flex flex-col gap-2 md:flex-row md:items-start print:flex-col">
                <div className={`${box} md:w-36 print:w-full`}>
                  <p className="label-mono text-muted">YOUR APP</p>
                  <p className="font-medium">{trail.app}</p>
                </div>
                <Arrow />
                <div className={`${box} md:w-48 print:w-full`}>
                  <p className="label-mono text-muted">{b.hub ? "HUB" : "NO HUB"}</p>
                  <p className="font-medium">{b.hub ? b.hub.name : "Direct to your network"}</p>
                  <p className="text-xs text-muted"><Plain>{b.link}</Plain></p>
                </div>
                <Arrow />
                <div className={`${box} md:w-40 print:w-full`}>
                  <p className="label-mono text-muted">HOW THEY TALK</p>
                  <p className="font-medium"><Plain>{b.protocol}</Plain></p>
                </div>
                <Arrow />
                <ul className="flex min-w-0 flex-1 flex-col gap-2 print:w-full">
                  {b.devices.map((d) => (
                    <li key={d.slotId} className={box}>
                      <p className="font-medium">{d.label}</p>
                      <p className="text-xs text-muted">
                        {d.roomName}
                        {!d.verified && " · specs not yet checked against the manufacturer"}
                      </p>
                      <ul className={`${rules ? "" : "hidden print:hidden"} mt-1 space-y-0.5 text-xs`}>
                        {d.checks.map((c) => (
                          <li key={c.text} className="flex items-start gap-1.5">
                            {c.status === "ok" ? <Check size={12} className="mt-0.5 shrink-0 text-accent" aria-label="Passed" /> : <AlertTriangle size={12} className="mt-0.5 shrink-0 text-danger" aria-label="You check" />}
                            <span>{c.text}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className={box}>
              <p className="label-mono text-muted">CHECKS PASSED</p>
              <p className="text-2xl font-bold tabular-nums">
                {trail.passed} of {trail.total}
              </p>
              <p className="text-xs text-muted">Install type, connection, wiring and 3-way, checked by the planner against its product list.</p>
              {trail.unverified > 0 && (
                <p className="mt-1 text-xs text-muted">
                  {trail.unverified} of your devices have specs not yet checked against the manufacturer, so treat their match as likely, not guaranteed.
                </p>
              )}
            </div>
            <div className={`${box} ${trail.toCheck.length ? "border-danger" : ""}`}>
              <p className={`label-mono ${trail.toCheck.length ? "text-danger" : "text-muted"}`}>YOU HAVE TO CHECK</p>
              {trail.toCheck.length === 0 ? (
                <p className="text-sm">Nothing. Every check above passed.</p>
              ) : (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm">
                  {trail.toCheck.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

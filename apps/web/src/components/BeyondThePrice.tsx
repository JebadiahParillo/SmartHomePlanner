import { useState } from "react";
import { Cloud, HardDrive } from "lucide-react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { Plain } from "./Plain";
import { beyondThePrice, localSwaps } from "../lib/beyond";

const LABEL = { local: "Works locally", hybrid: "Local and cloud", "cloud-only": "Needs the maker's cloud", unknown: "Cloud use not checked" } as const;
const BASIS = { maker: "maker's page", inferred: "inferred, not checked", unchecked: "not checked" } as const;

/** "Beyond the price": what each pick depends on or costs after purchase. Kept apart from the one-time total. */
export function BeyondThePrice({ result, summary, onPick }: { result: PlanResult; summary: PickSummary; onPick: (slotId: string, productId: string) => void }) {
  const [open, setOpen] = useState(false);
  const { rows, summary: s } = beyondThePrice(result, summary);
  const swaps = localSwaps(result, summary);
  if (!rows.length) return null;
  return (
    <section aria-label="Beyond the price" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3 print:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-soft">
          <Cloud size={16} /> {open ? "Hide beyond the price" : "Beyond the price"}
        </button>
        {!open && <span className="text-sm text-muted">Subscriptions, batteries and what keeps working without the internet.</span>}
      </div>
      {open && (
        <div className="title-block space-y-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Beyond the price</h2>
          <p className="text-sm text-muted">
            These are not in the one-time total above, and we don&apos;t put a dollar figure on them. Anything marked &ldquo;not checked&rdquo; hasn&apos;t been
            confirmed against the maker&apos;s page, so look it up before you buy.
          </p>
          <ul className="grid gap-2 sm:grid-cols-3">
            <li className="rounded-2xl border border-border bg-surface p-3 text-sm">
              <strong className="block text-lg tabular-nums">{s.local} of {s.devices}</strong>
              devices likely work without internet (inferred from their wireless standard)
            </li>
            <li className="rounded-2xl border border-border bg-surface p-3 text-sm">
              <strong className="block text-lg tabular-nums">{s.batteryDevices}</strong>
              battery-powered devices
            </li>
            <li className="rounded-2xl border border-border bg-surface p-3 text-sm">
              <strong className="block text-lg tabular-nums">{s.subscriptionsUnchecked} of {s.devices}</strong>
              devices with subscription needs not checked{s.subscriptionsNamed ? `; ${s.subscriptionsNamed} have a subscription option` : ""}
            </li>
          </ul>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <button
              type="button"
              className="btn-soft"
              disabled={!swaps.size}
              onClick={() => swaps.forEach((productId, slotId) => onPick(slotId, productId))}
            >
              <HardDrive size={16} /> Prefer local control
            </button>
            <span className="text-sm text-muted">
              {swaps.size ? `Swaps ${swaps.size} pick${swaps.size > 1 ? "s" : ""} to a local option; the one-time total may change.` : "Every pick already has a local option, or no local alternative exists."}
            </span>
          </div>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {rows.map((r) => (
              <li key={r.slotId} className="space-y-1 p-3 text-sm">
                <p className="font-medium">
                  {r.quantity > 1 ? `${r.quantity} × ` : ""}{r.productName} <span className="font-normal text-muted">· {r.roomName}</span>
                </p>
                <ul className="space-y-0.5 text-muted">
                  <li>
                    <Plain>{LABEL[r.facts.cloud.value]}</Plain> <em>({BASIS[r.facts.cloud.basis]})</em>
                  </li>
                  <li>
                    {r.facts.subscription.basis === "maker"
                      ? `Subscription: ${r.facts.subscription.value}${r.facts.subscription.note ? `. ${r.facts.subscription.note}` : ""}`
                      : "Subscription needs not checked"}
                  </li>
                  {r.facts.battery && (
                    <li>
                      {r.facts.battery.basis === "maker" ? `Battery: ${r.facts.battery.type}${r.facts.battery.note ? `. ${r.facts.battery.note}` : ""}` : r.facts.battery.note}
                    </li>
                  )}
                  {r.facts.firmware && <li>Firmware: {r.facts.firmware}</li>}
                  {r.facts.source && (
                    <li>
                      <a href={r.facts.source} target="_blank" rel="noreferrer" className="text-accent underline">Maker&apos;s page</a>, checked {r.facts.checked}
                    </li>
                  )}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

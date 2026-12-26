import { useState } from "react";
import { PowerOff } from "lucide-react";
import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "../lib/picks";
import { outageView, type OutageRow } from "../lib/outage";

const BASIS = { maker: "maker's page", inferred: "inferred from the wireless standard, not checked", unchecked: "not checked" } as const;

function List({ title, rows, note }: { title: string; rows: OutageRow[]; note?: (r: OutageRow) => string }) {
  if (!rows.length) return null;
  return (
    <div className="space-y-1">
      <h4 className="font-medium">{title}</h4>
      <ul className="space-y-0.5 text-sm text-muted">
        {rows.map((r) => (
          <li key={r.slotId}>
            {r.quantity > 1 ? `${r.quantity} × ` : ""}{r.productName} · {r.roomName}
            {note ? <em> ({note(r)})</em> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "If the internet or power goes out": collapsed by default. Every line says whether it is from the maker, inferred, or not checked. */
export function OutagePanel({ result, summary }: { result: PlanResult; summary: PickSummary }) {
  const [open, setOpen] = useState(false);
  const v = outageView(result, summary);
  if (!v.rows.length) return null;
  const basis = (r: OutageRow) => BASIS[r.internetBasis];
  return (
    <section aria-label="If the internet or power goes out" className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-3 print:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="btn-soft">
          <PowerOff size={16} /> {open ? "Hide outage check" : "If the internet or power goes out"}
        </button>
        {!open && <span className="text-sm text-muted">{v.internet.keeps.length} of {v.rows.length} picks likely keep working offline; {v.power.keeps.length} run on batteries.</span>}
      </div>
      {open && (
        <div className="title-block space-y-4 p-4 sm:p-5">
          <h2 className="text-lg font-semibold">If the internet or power goes out</h2>
          <p className="text-sm text-muted">
            Nothing here is in the one-time total. Power facts come from each product&apos;s power source in our catalog. Internet facts are inferred from the wireless standard unless a line says
            &ldquo;maker&apos;s page&rdquo;; treat &ldquo;inferred&rdquo; as a guess and check the maker before relying on it for a lock, alarm or leak sensor.
          </p>

          <h3 className="font-semibold">No internet</h3>
          <List title="Likely keep working" rows={v.internet.keeps} note={basis} />
          <List title="Some features need the internet" rows={v.internet.partial} note={basis} />
          <List title="Stop working" rows={v.internet.stops} note={basis} />
          <List title="Not checked" rows={v.internet.unchecked} note={basis} />
          <p className="text-sm text-muted">
            Voice assistants and controlling things from away from home usually need the internet even for devices that work locally. We haven&apos;t checked this for each ecosystem.
          </p>

          <h3 className="font-semibold">No power</h3>
          <List title="Run on batteries (the battery may still run down)" rows={v.power.keeps} />
          <List title="Stop without mains power" rows={v.power.stops} />
          {(v.hubsNeedingPower.length > 0 || v.power.stops.length > 0) && (
            <p className="text-sm">
              <strong>Backup power:</strong> the hub{v.hubsNeedingPower.length === 1 ? "" : "s"}{v.hubsNeedingPower.length ? ` (${v.hubsNeedingPower.join(", ")})` : ""} and your Wi-Fi router plug into the wall.
              A small battery backup (UPS) on them keeps what runs on a hub and batteries going. We don&apos;t pick or price one; the runtime depends on the model and what is plugged in.
            </p>
          )}

          {(v.lockNotes.length > 0 || v.alerting.length > 0) && (
            <>
              <h3 className="font-semibold">Locks and alarms</h3>
              {v.lockNotes.map((n) => <p key={n.slotId} className="text-sm">{n.text}</p>)}
              {v.alerting.length > 0 && (
                <p className="text-sm">
                  A leak sensor or smoke/CO alarm that is offline can&apos;t message your phone. Don&apos;t rely on this plan alone for safety: check that each alarm sounds on its own and has battery backup.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

import { useMemo, useState } from "react";
import { meshAdvice, type Home, type MeshProtocol, type PlanResult } from "@shp/engine";
import { sourceLabel } from "../lib/meshText";
import { money } from "./controls";

/** How many Thread, Zigbee and Z-Wave repeaters and border routers to expect. Approximate, with the rule behind each number. */
export function MeshCoverage({ home, result }: { home: Home; result: PlanResult }) {
  const [rooms, setRooms] = useState<Partial<Record<MeshProtocol, number>>>({});
  const advice = useMemo(() => meshAdvice(result, home, undefined, { roomsPerRepeater: rooms }), [result, home, rooms]);
  if (!advice.protocols.length) return null;
  return (
    <details className="space-y-2 print:hidden" data-testid="mesh-coverage">
      <summary className="cursor-pointer text-lg font-semibold">
        Mesh coverage{advice.repeaters.length > 0 && <span className="ml-2 text-sm font-normal text-muted">{advice.repeaters.reduce((n, r) => n + r.quantity, 0)} more to consider</span>}
      </summary>
      <p className="text-sm text-muted">
        Thread, Zigbee and Z-Wave devices pass messages along through plugged-in devices. Battery sensors don't. This is an estimate from your rooms, not a radio survey.
      </p>
      <ul className="space-y-3">
        {advice.protocols.map((p) => (
          <li key={p.protocol} className="rounded-[var(--radius)] border border-border p-3">
            <h3 className="font-semibold">{p.label}</h3>
            <p className="text-sm">{p.reason}</p>
            <p className="mt-1 text-xs text-muted">
              {p.devices} device{p.devices === 1 ? "" : "s"} in {p.roomsWithDevices} room{p.roomsWithDevices === 1 ? "" : "s"}: {p.mainsDevices} plugged in or wired, {p.batteryDevices} battery.
            </p>
            {p.borderRouters && <p className="mt-1 text-sm">{p.borderRouters.reason}</p>}
            <label className="mt-2 flex items-center gap-2 text-xs">
              Rooms one repeater reaches
              <input
                type="number"
                min={1}
                max={10}
                value={p.roomsPerRepeater}
                onChange={(e) => {
                  const n = Math.floor(Number(e.target.value));
                  setRooms((r) => ({ ...r, [p.protocol]: n >= 1 && n <= 10 ? n : undefined }));
                }}
                className="w-16 rounded-[var(--radius)] border border-border bg-background px-2 py-1"
              />
              {p.overridden ? (
                <button type="button" className="btn-soft" onClick={() => setRooms((r) => ({ ...r, [p.protocol]: undefined }))}>
                  Reset
                </button>
              ) : (
                <span className="text-muted">{sourceLabel(p.roomsPerRepeaterFact)}</span>
              )}
            </label>
          </li>
        ))}
      </ul>
      {advice.repeaters.length > 0 && (
        <div className="text-sm">
          <h3 className="font-semibold">Worth adding</h3>
          <ul className="list-disc pl-5">
            {advice.repeaters.map((r) => (
              <li key={`${r.protocol}-${r.productId}`}>
                {r.quantity} × {r.name}: {money(r.lineTotal)}
                {r.priceIsExample && <span className="text-xs text-muted"> (example price)</span>}
                <span className="block text-xs text-muted">{r.reason}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted">These are not in the totals above. Add them to your own list if you agree.</p>
        </div>
      )}
      <p className="text-xs text-muted">{advice.disclaimer}</p>
    </details>
  );
}

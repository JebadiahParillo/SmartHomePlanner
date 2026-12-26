import { useMemo } from "react";
import { AlertTriangle, Columns3 } from "lucide-react";
import { Collapsible } from "./Collapsible";
import type { Home } from "@shp/engine";
import { compareEcosystems } from "../lib/ecosystemCompare";
import type { Bans } from "../lib/expert";
import { money } from "./controls";

/** The same plan under every app: total, hubs, and what no longer fits. Totals match the plan you get after switching. */
export function EcosystemCompare({
  bans,
  secondEcosystemId,
  home,
  ecosystemId,
  fewestHubs,
  tier,
  overrides,
  prices,
  livePrices,
  onSwitch,
}: {
  bans: Bans;
  secondEcosystemId: string | null;
  home: Home;
  ecosystemId: string;
  fewestHubs: boolean;
  tier: number;
  overrides: Record<string, string>;
  /** productId → unit price in use (store or typed in); `livePrices` is the typed-in part. */
  prices: Record<string, number>;
  livePrices: Record<string, number>;
  onSwitch: (id: string) => void;
}) {
  const cols = useMemo(() => {
    const storePrices = Object.fromEntries(Object.entries(prices).filter(([id]) => !(id in livePrices)));
    return compareEcosystems({ home, ecosystemId, secondEcosystemId, fewestHubs, tier, overrides, livePrices, storePrices, bans });
  }, [home, ecosystemId, fewestHubs, tier, overrides, prices, livePrices, bans, secondEcosystemId]);
  const anyInferred = cols.some((c) => c.inferred);
  const cheapest = Math.min(...cols.filter((c) => c.unsupported.length === 0).map((c) => c.total));
  return (
    <Collapsible
      title="Compare this plan in other apps"
      icon={<Columns3 size={18} />}
    >
      <p className="text-sm text-muted">
        Your same rooms and devices, planned for each app. Totals are what you'd pay after switching, with your budget level and hub choice kept. Manual product picks are cleared when you switch.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr>
              <th className="w-24 p-2"><span className="sr-only">Detail</span></th>
              {cols.map((c) => (
                <th key={c.ecosystemId} className="p-2 align-top font-semibold">
                  {c.name}
                  {c.current && <span className="block text-xs font-normal text-accent">your plan now</span>}
                  {c.inferred && <span className="block text-xs font-normal text-warning">fit inferred, not checked</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-border">
              <th scope="row" className="p-2 text-xs font-medium text-muted">Total</th>
              {cols.map((c) => (
                <td key={c.ecosystemId} className="p-2 font-semibold tabular-nums">
                  {money(c.total)}
                  {c.unsupported.length > 0 && <span className="block text-xs font-normal text-muted">without the {c.unsupported.length} that don't fit</span>}
                  {c.unsupported.length === 0 && c.total === cheapest && cols.length > 1 && <span className="block text-xs font-normal text-accent">lowest</span>}
                  {c.exampleOnly && <span className="block text-xs font-normal text-muted">example prices</span>}
                </td>
              ))}
            </tr>
            <tr className="border-t border-border">
              <th scope="row" className="p-2 text-xs font-medium text-muted">Hubs to buy</th>
              {cols.map((c) => (
                <td key={c.ecosystemId} className="p-2">
                  {c.hubs.length === 0 ? "None" : (
                    <>
                      {c.hubs.length}
                      <span className="block text-xs text-muted">{c.hubs.map((h) => h.name).join(", ")}</span>
                    </>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-border">
              <th scope="row" className="p-2 text-xs font-medium text-muted">Doesn't fit</th>
              {cols.map((c) => (
                <td key={c.ecosystemId} className="p-2">
                  {c.unsupported.length === 0 ? (
                    <span className="text-muted">Everything fits</span>
                  ) : (
                    <ul className="space-y-1">
                      {c.unsupported.map((u) => (
                        <li key={u.slotId} className="text-xs">
                          <AlertTriangle size={12} className="mr-1 inline text-danger" aria-hidden />
                          {u.label}
                          <span className="block text-muted">{u.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              ))}
            </tr>
            <tr className="border-t border-border">
              <th scope="row"><span className="sr-only">Switch</span></th>
              {cols.map((c) => (
                <td key={c.ecosystemId} className="p-2">
                  {!c.current && (
                    <button type="button" className="btn-soft" onClick={() => onSwitch(c.ecosystemId)} aria-label={`Switch to ${c.name}`}>
                      Switch
                    </button>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {anyInferred && (
        <p className="text-xs text-muted">
          Alexa and SmartThings fit is guessed from each product's wireless standards. It hasn't been checked product by product, so confirm on the maker's page before you buy.
        </p>
      )}
    </Collapsible>
  );
}

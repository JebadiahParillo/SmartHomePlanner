import { defaultCatalog, plan, type Catalog, type Home } from "@shp/engine";
import { applyBans, NO_BANS, type Bans } from "./expert";
import { choosePicks } from "./picks";

/** Ecosystems whose device support is guessed from each product's radios, not checked product by product. */
export const INFERRED_ECOSYSTEMS = ["amazon-alexa", "smartthings"];

export interface Unsupported {
  slotId: string;
  /** "Living room – Ceiling light" */
  label: string;
  reason: string;
}

export interface EcosystemColumn {
  ecosystemId: string;
  name: string;
  /** The ecosystem the plan is in right now. */
  current: boolean;
  /** Everything you'd buy for the items that fit: devices plus hubs. */
  total: number;
  hubs: Array<{ hubId: string; name: string; price: number }>;
  /** Items this ecosystem can't do with this catalog. Their cost is not in the total. */
  unsupported: Unsupported[];
  /** Support for this ecosystem is inferred from radios, not confirmed per product. */
  inferred: boolean;
  /** True when every price in the total is a placeholder or an estimate, with none from a store or typed in. */
  exampleOnly: boolean;
}

export interface CompareInput {
  home: Home;
  ecosystemId: string;
  /** Used alongside every column's ecosystem; a column for that ecosystem itself prices it alone. */
  secondEcosystemId?: string | null;
  fewestHubs: boolean;
  tier: number;
  overrides: Record<string, string>;
  livePrices: Record<string, number>;
  storePrices: Record<string, number>;
  /** For tests: a catalog other than the shipped one. */
  catalog?: Catalog;
  /** Left out of every column, as in the plan on screen. */
  bans?: Bans;
}

/**
 * The same home under every ecosystem, priced the way the plan page prices it. Switching ecosystem clears
 * manual picks, so only the current ecosystem keeps `overrides`; each total is the one you get after switching.
 */
export function compareEcosystems(i: CompareInput): EcosystemColumn[] {
  const catalog = applyBans(i.catalog ?? defaultCatalog, i.bans ?? NO_BANS);
  return catalog.ecosystems.map((eco) => {
    const current = eco.id === i.ecosystemId;
    const second = i.secondEcosystemId && i.secondEcosystemId !== eco.id ? i.secondEcosystemId : undefined;
    const result = plan(i.home, eco.id, catalog, { fewestHubs: i.fewestHubs, ...(second ? { secondEcosystemId: second } : {}) });
    const picks = choosePicks(result, i.tier, current ? i.overrides : {}, i.livePrices, i.storePrices, !i.fewestHubs);
    const label = (slotId: string) => {
      const s = result.slots.find((x) => x.id === slotId)!;
      return `${s.roomName} – ${s.needLabel}`;
    };
    const unsupported = result.slots
      .filter((s) => !picks.picks.has(s.id))
      .map((s) => {
        const w = result.warnings.find((x) => x.slotId === s.id && (x.code === "UNSUPPORTED_PROTOCOL" || x.code === "UNSUPPORTED_SECOND_ECOSYSTEM" || x.code === "NO_MATCH"));
        return {
          slotId: s.id,
          label: label(s.id),
          reason:
            w?.code === "UNSUPPORTED_SECOND_ECOSYSTEM"
              ? `Nothing in the catalog works with both ${eco.name} and the second app`
              : w?.code === "UNSUPPORTED_PROTOCOL"
                ? `Nothing in the catalog works with ${eco.name}`
                : "No product in the catalog fits",
        };
      });
    return {
      ecosystemId: eco.id,
      name: eco.name,
      current,
      total: picks.total,
      hubs: picks.hubs.map((h) => ({ hubId: h.hubId, name: h.name, price: h.price })),
      unsupported,
      inferred: INFERRED_ECOSYSTEMS.includes(eco.id),
      exampleOnly: [...picks.picks.values()].every((p) => p.priceSource === "example"),
    };
  });
}

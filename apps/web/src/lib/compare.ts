import { defaultCatalog, type Offering } from "@shp/engine";

export const MAX_COMPARE = 3;

const protocolName = new Map(defaultCatalog.protocols.map((p) => [p.id, p.name]));
const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));

export interface CompareCell {
  text: string;
  /** True only when the product's specs were checked against a manufacturer datasheet. */
  verified: boolean;
  note?: string;
}

export interface CompareRow {
  label: string;
  /** "spec" rows come from the product's checked data; "info" rows (price, dates) are not specs. */
  kind: "spec" | "info";
  cells: CompareCell[];
  differs: boolean;
}

export interface CompareColumn {
  productId: string;
  name: string;
  brand: string;
  verified: boolean;
  datasheet: string | null;
  link: string | null;
}

export interface CompareTable {
  columns: CompareColumn[];
  rows: CompareRow[];
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** Add or remove a product from the compare list, keeping at most MAX_COMPARE. */
export function toggleCompare(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  return ids.length >= MAX_COMPARE ? ids : [...ids, id];
}

/** Line up 2-3 alternatives for one slot. Every cell comes from the offering; unchecked specs say so. */
export function compareOffers(offers: Offering[]): CompareTable {
  const columns = offers.map((o) => ({
    productId: o.productId,
    name: o.name,
    brand: o.brand,
    verified: o.datasheet !== null,
    datasheet: o.datasheet,
    link: o.link,
  }));
  const row = (label: string, kind: CompareRow["kind"], cell: (o: Offering) => Omit<CompareCell, "verified"> & { verified?: boolean }): CompareRow => {
    const cells = offers.map((o) => {
      const c = cell(o);
      return { ...c, verified: c.verified ?? o.datasheet !== null } as CompareCell;
    });
    return { label, kind, cells, differs: new Set(cells.map((c) => c.text)).size > 1 };
  };
  const rows: CompareRow[] = [
    row("Price", "info", (o) => ({
      text: usd(o.unitPrice),
      verified: !o.priceIsExample,
      note: o.priceIsExample ? "Example price, not a real quote" : undefined,
    })),
    row("Tier", "info", (o) => ({ text: o.tier, verified: true })),
    row("Connects with", "spec", (o) => ({ text: protocolName.get(o.protocolUsed) ?? o.protocolUsed })),
    row("Needs a hub", "spec", (o) => ({
      text: o.via.kind === "hub" ? hubName.get(o.via.hubId) ?? o.via.hubId : "No, connects directly",
      note: o.needsExtraHub ? "Adds a hub to your plan" : undefined,
    })),
    row("Install", "spec", (o) => ({ text: o.installType === "permanent" ? "Permanent (in-wall)" : "Temporary" })),
    row("Power", "spec", (o) => ({ text: o.power })),
    row("Neutral wire", "spec", (o) => ({ text: o.requiresNeutral ? "Required" : "Not needed" })),
    row("3-way", "spec", (o) => ({ text: o.supportsThreeWay ? "Supported" : "Not supported" })),
    row("Last checked", "info", (o) => ({ text: o.lastVerified, verified: o.datasheet !== null })),
  ];
  return { columns, rows };
}

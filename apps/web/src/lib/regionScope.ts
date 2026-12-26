import { regionCoverage, type Catalog } from "@shp/engine";

export interface RegionScope {
  covered: string[];
  headline: string;
  notYet: { name: string; differences: string[] }[];
  why: string;
}

const the = (name: string) => (/^(United|European)/.test(name) ? `the ${name}` : name);

/** Which regions the catalog can recommend for, and why the rest are left out. */
export function regionScope(catalog: Catalog): RegionScope {
  const rows = regionCoverage(catalog);
  const covered = rows.filter((r) => r.products > 0).map((r) => r.name);
  const names = covered.map(the);
  const list = names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return {
    covered,
    headline: covered.length === 1 ? `Covers ${list} only for now.` : `Covers ${list}.`,
    notYet: rows.filter((r) => r.products === 0).map((r) => ({ name: r.name, differences: r.differences })),
    why: "Mains voltage, plugs, wall boxes and radio bands differ by region, so a product is only offered for a region once a source from its maker says it is sold and safe there.",
  };
}

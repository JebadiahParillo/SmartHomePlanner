import type { Catalog, RegionId } from "./schema";

export interface RegionInfo {
  id: RegionId;
  name: string;
  /** Plain differences a buyer must check. General facts, not product claims. */
  differences: string[];
}

export const REGIONS: RegionInfo[] = [
  { id: "US", name: "United States", differences: ["Mains is about 120 V with US plugs and US wall boxes.", "Z-Wave devices use the US radio band."] },
  { id: "UK", name: "United Kingdom", differences: ["Mains is about 230 V with Type G plugs.", "Many UK light switches have no neutral wire and use different back boxes.", "Z-Wave devices use the European radio band."] },
  { id: "EU", name: "European Union", differences: ["Mains is about 230 V; plug types differ by country.", "Wall boxes and switch sizes differ by country.", "Z-Wave devices use the European radio band."] },
  { id: "CA", name: "Canada", differences: ["Mains is about 120 V with US-style plugs.", "Retailers and product listings differ from the US."] },
];

export function regionName(id: RegionId): string {
  return REGIONS.find((r) => r.id === id)?.name ?? id;
}

export interface RegionCoverage extends RegionInfo {
  /** Products listed for this region. Zero means the planner has nothing it can recommend there. */
  products: number;
}

export function regionCoverage(catalog: Catalog): RegionCoverage[] {
  return REGIONS.map((r) => ({ ...r, products: catalog.products.filter((p) => p.regions.includes(r.id)).length }));
}

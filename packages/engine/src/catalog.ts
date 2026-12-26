import protocols from "../../../data/protocols.json";
import ecosystems from "../../../data/ecosystems.json";
import hubs from "../../../data/hubs.json";
import deviceClasses from "../../../data/device-classes.json";
import needs from "../../../data/needs.json";
import products from "../../../data/products.json";
import { Catalog } from "./schema";

/** Parse and validate raw catalog data. Throws a ZodError on malformed data. */
export function parseCatalog(raw: unknown): Catalog {
  return Catalog.parse(raw);
}

/** The bundled sample catalog from `data/`. Prices are placeholder examples. */
export const defaultCatalog: Catalog = parseCatalog({
  protocols,
  ecosystems,
  hubs,
  deviceClasses,
  needs,
  products,
});

/**
 * Cross-reference checks the zod schema can't express. Returns human-readable problems; empty means OK.
 */
export function validateCatalogReferences(c: Catalog): string[] {
  const problems: string[] = [];
  const hubIds = new Set(c.hubs.map((h) => h.id));
  const ecoIds = new Set(c.ecosystems.map((e) => e.id));
  const classIds = new Set(c.deviceClasses.map((d) => d.id));
  const hubById = new Map(c.hubs.map((h) => [h.id, h]));

  const dupes = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) problems.push(`duplicate ${label} id: ${id}`);
      seen.add(id);
    }
  };
  dupes("product", c.products.map((p) => p.id));
  dupes("hub", c.hubs.map((h) => h.id));
  dupes("ecosystem", c.ecosystems.map((e) => e.id));
  dupes("need", c.needs.map((n) => n.id));
  dupes("device class", c.deviceClasses.map((d) => d.id));

  for (const e of c.ecosystems) {
    for (const [proto, support] of Object.entries(e.protocolSupport)) {
      if (support?.mode !== "hub") continue;
      for (const hid of support.hubOptions) {
        const hub = hubById.get(hid);
        if (!hub) problems.push(`ecosystem ${e.id}: unknown hub ${hid}`);
        else {
          if (!hub.worksWith.includes(e.id)) problems.push(`ecosystem ${e.id}: hub ${hid} does not list it in worksWith`);
          if (!hub.provides.includes(proto as never)) problems.push(`ecosystem ${e.id}: hub ${hid} does not provide ${proto}`);
        }
      }
    }
  }
  for (const h of c.hubs) {
    for (const eid of h.worksWith) if (!ecoIds.has(eid)) problems.push(`hub ${h.id}: unknown ecosystem ${eid}`);
  }
  for (const n of c.needs) {
    for (const cls of [n.temporaryClass, n.permanentClass]) {
      if (cls !== null && !classIds.has(cls)) problems.push(`need ${n.id}: unknown device class ${cls}`);
    }
    if (n.temporaryClass === null && n.permanentClass === null) problems.push(`need ${n.id}: has no device class`);
  }
  for (const p of c.products) {
    if (!classIds.has(p.deviceClass)) problems.push(`product ${p.id}: unknown device class ${p.deviceClass}`);
    for (const b of [...(p.requiresBridge ? [p.requiresBridge] : []), ...p.bridges]) {
      const hub = hubById.get(b);
      if (!hub) problems.push(`product ${p.id}: unknown bridge ${b}`);
      else if (hub.kind !== "vendor-bridge") problems.push(`product ${p.id}: ${b} is not a vendor bridge`);
    }
    if (p.actsAsHub && !hubById.has(p.actsAsHub)) problems.push(`product ${p.id}: unknown hub ${p.actsAsHub}`);
    for (const eid of p.ecosystems) if (!ecoIds.has(eid)) problems.push(`product ${p.id}: unknown ecosystem ${eid}`);
    if (p.regions.length === 0) problems.push(`product ${p.id}: lists no region`);
    for (const r of p.regions) if (r !== "US" && !p.datasheet) problems.push(`product ${p.id}: listed for ${r} needs a datasheet`);
    if (!p.price.isExample) problems.push(`product ${p.id}: sample prices must be marked isExample`);
  }
  for (const h of c.hubs) {
    if (h.regions.length === 0) problems.push(`hub ${h.id}: lists no region`);
  }
  for (const h of c.hubs) if (!h.price.isExample) problems.push(`hub ${h.id}: sample prices must be marked isExample`);
  return problems;
}

/**
 * Write a prices.json for the static site: one SerpApi search per catalog product.
 * Usage: npm run refresh:prices [-- out/path/prices.json]   (needs SERPAPI_KEY)
 * Default output: apps/web/public/prices.json (git-ignored; the Pages workflow builds it).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defaultCatalog } from "@shp/engine";
import { buildPriceSnapshot } from "../src/snapshot";

const out = resolve(process.argv[2] ?? "../web/public/prices.json");
const snap = await buildPriceSnapshot(defaultCatalog.products, process.env);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(snap, null, 2) + "\n");
const n = Object.keys(snap.prices).length;
console.log(`Wrote ${n} of ${defaultCatalog.products.length} prices to ${out} (${snap.failed.length} searches failed).`);
// A run with no prices at all means the key or quota is bad; fail so the workflow keeps the old site.
process.exit(n === 0 ? 1 : 0);

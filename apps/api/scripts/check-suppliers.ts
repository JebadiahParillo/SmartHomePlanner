/**
 * Verify supplier credentials from .env with one real search per configured supplier.
 * Usage: npm run check:suppliers
 * Prints status only; never prints key values.
 */
import { clearPriceCache, livePrices, suppliers } from "../src/prices";

const probe = { brand: "TP-Link", name: "Tapo P125M Matter Mini Plug" };

clearPriceCache();
const { query, results } = await livePrices(probe, process.env);
console.log(`Test search: "${query}"\n`);
let failed = false;
for (const r of results) {
  if (r.status === "ok") console.log(`✔ ${r.name}: ${r.offers.length} matching listing(s)${r.offers[0] ? `, from $${r.offers[0].price}` : ""}`);
  else if (r.status === "not-configured") console.log(`– ${r.name}: not configured (see ${r.setupUrl})`);
  else {
    failed = true;
    console.log(`✘ ${r.name}: ${r.message}`);
  }
}
if (suppliers.every((s) => !s.isConfigured(process.env))) console.log("\nNo suppliers configured yet. Copy .env.example to .env and add keys.");
process.exit(failed ? 1 : 0);

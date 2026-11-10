import type { Product } from "@shp/engine";
import { amazon } from "./suppliers/amazon";
import { bestbuy } from "./suppliers/bestbuy";
import { ebay } from "./suppliers/ebay";
import { googleShopping } from "./suppliers/googleShopping";
import type { FetchLike, SupplierAdapter, SupplierEnv, SupplierOffer, SupplierResult } from "./types";

export const suppliers: SupplierAdapter[] = [googleShopping, bestbuy, amazon, ebay];

const TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; offers: SupplierOffer[] }>();
export const clearPriceCache = () => cache.clear();

/** Search text for a catalog product: brand + name without parenthesised model notes. */
export function searchQueryFor(p: Pick<Product, "brand" | "name">): string {
  const name = p.name.replace(/\([^)]*\)/g, " ");
  const withBrand = name.toLowerCase().includes(p.brand.toLowerCase()) ? name : `${p.brand} ${name}`;
  return withBrand.replace(/\s+/g, " ").trim();
}

/**
 * Keyword search returns loose matches (cases, bundles, other brands). Keep listings whose title
 * mentions the brand and shares at least half of the query's distinctive words.
 */
export function isLikelyMatch(title: string, p: Pick<Product, "brand" | "name">): boolean {
  const t = title.toLowerCase();
  const brandWord = p.brand.toLowerCase().split(/\s+/)[0]!;
  if (!t.includes(brandWord)) return false;
  const words = searchQueryFor(p)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 && w !== brandWord);
  if (words.length === 0) return true;
  const hits = words.filter((w) => t.includes(w)).length;
  return hits / words.length >= 0.5;
}

export async function livePrices(
  product: Pick<Product, "brand" | "name">,
  env: SupplierEnv,
  fetchImpl: FetchLike = fetch,
  enabled: SupplierAdapter[] = suppliers,
): Promise<{ query: string; results: SupplierResult[] }> {
  const query = searchQueryFor(product);
  const results = await Promise.all(
    enabled.map(async (s): Promise<SupplierResult> => {
      if (!s.isConfigured(env)) return { supplier: s.id, name: s.name, status: "not-configured", setupUrl: s.setupUrl };
      const key = `${s.id}|${query}`;
      const hit = cache.get(key);
      if (hit && Date.now() - hit.at < TTL_MS) {
        return { supplier: s.id, name: s.name, status: "ok", offers: hit.offers, cached: true };
      }
      try {
        const offers = (await s.search(query, env, fetchImpl))
          .filter((o) => isLikelyMatch(o.title, product))
          .sort((a, b) => a.price - b.price);
        cache.set(key, { at: Date.now(), offers });
        return { supplier: s.id, name: s.name, status: "ok", offers, cached: false };
      } catch (e) {
        return { supplier: s.id, name: s.name, status: "error", message: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
  return { query, results };
}

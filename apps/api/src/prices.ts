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

/** Words that mark a listing as something other than the single product, unless the product's own name has them. */
const NOT_THE_PRODUCT = ["bundle", "pack", "kids", "kid", "mount", "adapter", "refurbished", "renewed", "used", "case", "cover", "replacement"];

/**
 * Keyword search returns loose matches (cases, bundles, other models). Keep listings whose title
 * mentions the brand, has every model number from the query (words with a digit, like P125M or ZEN76),
 * shares at least half of the other distinctive words, and isn't a bundle, accessory or used unit.
 */
export function isLikelyMatch(title: string, p: Pick<Product, "brand" | "name">): boolean {
  const t = title.toLowerCase();
  const brandWord = p.brand.toLowerCase().split(/\s+/)[0]!;
  if (!t.includes(brandWord)) return false;
  const query = searchQueryFor(p).toLowerCase();
  const words = query.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && w !== brandWord);
  const models = query.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && /\d/.test(w) && /\p{L}/u.test(w));
  if (models.some((m) => !t.replace(/[^\p{L}\p{N}]+/gu, "").includes(m))) return false;
  const titleWords = new Set(t.split(/[^\p{L}\p{N}]+/u));
  const queryWords = new Set(query.split(/[^\p{L}\p{N}]+/u));
  if (NOT_THE_PRODUCT.some((w) => titleWords.has(w) && !queryWords.has(w))) return false;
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

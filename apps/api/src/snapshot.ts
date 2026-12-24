import type { Product } from "@shp/engine";
import { livePrices } from "./prices";
import { googleShopping } from "./suppliers/googleShopping";
import type { FetchLike, SupplierEnv } from "./types";

export interface SnapshotPrice {
  amount: number;
  currency: string;
  seller?: string;
  title: string;
  url: string;
  inStock?: boolean;
  /** YYYY-MM-DD the listing was read. */
  retrievedAt: string;
}

/** What the static site reads: one verified listing per product, all from one named source. */
export interface PriceSnapshot {
  generatedAt: string;
  source: string;
  prices: Record<string, SnapshotPrice>;
  /** Products whose search errored this run; they keep their previous or example price. */
  failed: string[];
}

type SnapshotProduct = Pick<Product, "id" | "brand" | "name"> & { discontinued?: boolean };

/** Search Google Shopping (SerpApi) once per live product and keep the cheapest matching listing. */
export async function buildPriceSnapshot(
  products: SnapshotProduct[],
  env: SupplierEnv,
  fetchImpl: FetchLike = fetch,
  now: Date = new Date(),
): Promise<PriceSnapshot> {
  if (!googleShopping.isConfigured(env)) throw new Error("SERPAPI_KEY is not set");
  const snap: PriceSnapshot = { generatedAt: now.toISOString(), source: "Google Shopping via SerpApi", prices: {}, failed: [] };
  for (const p of products) {
    if (p.discontinued) continue;
    const { results } = await livePrices(p, env, fetchImpl, [googleShopping]);
    const r = results[0]!;
    if (r.status === "error") {
      snap.failed.push(p.id);
      continue;
    }
    if (r.status !== "ok") continue;
    const best = r.offers[0]; // livePrices sorts by price
    if (!best) continue;
    snap.prices[p.id] = {
      amount: best.price,
      currency: best.currency,
      seller: best.seller,
      title: best.title,
      url: best.url,
      inStock: best.inStock,
      retrievedAt: now.toISOString().slice(0, 10),
    };
  }
  return snap;
}

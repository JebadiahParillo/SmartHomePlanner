import { SupplierHttpError, type SupplierAdapter } from "../types";

/*
 * Google Shopping via SerpApi: one key, many stores (Best Buy, Walmart, Home Depot, Amazon, …).
 * Docs: https://serpapi.com/google-shopping-api  — free plan: 250 searches/month, 50/hour.
 * Only successful searches count; identical searches within an hour are served from SerpApi's cache for free.
 */

interface ShoppingResult {
  title: string;
  source?: string;
  extracted_price?: number;
  price?: string;
  /** Google's own product page for the item. */
  product_link?: string;
  /** The store's own page, when SerpApi includes it. */
  link?: string;
  thumbnail?: string;
  delivery?: string;
}

const MAX_RESULTS = 5;

export const googleShopping: SupplierAdapter = {
  id: "google-shopping",
  name: "Google Shopping",
  setupUrl: "https://serpapi.com/users/sign_up",
  isConfigured: (env) => Boolean(env.SERPAPI_KEY),

  async search(query, env, fetchImpl) {
    const params = new URLSearchParams({
      engine: "google_shopping",
      q: query,
      gl: "us",
      hl: "en",
      api_key: env.SERPAPI_KEY!,
    });
    const res = await fetchImpl(`https://serpapi.com/search.json?${params}`);
    const body = (await res.json().catch(() => ({}))) as { shopping_results?: ShoppingResult[]; error?: string };
    if (!res.ok || body.error) throw new SupplierHttpError("google-shopping", res.status, body.error ?? res.statusText);
    return (body.shopping_results ?? [])
      .filter((r) => typeof r.extracted_price === "number" && r.product_link)
      .slice(0, MAX_RESULTS)
      .map((r) => ({
        supplier: "google-shopping" as const,
        title: r.title,
        price: r.extracted_price!,
        currency: "USD",
        // Prefer the store's own page; product_link is a Google Shopping page listing several stores.
        url: r.link ?? r.product_link!,
        imageUrl: r.thumbnail,
        // Which store is selling it (e.g. "Best Buy", "Walmart").
        seller: r.source,
        condition: r.delivery,
      }));
  },
};

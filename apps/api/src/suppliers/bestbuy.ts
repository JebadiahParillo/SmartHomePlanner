import { SupplierHttpError, type SupplierAdapter } from "../types";

interface BestBuyProduct {
  sku: number;
  name: string;
  salePrice?: number;
  regularPrice?: number;
  url: string;
  image?: string;
  onlineAvailability?: boolean;
}

/** Best Buy Products API: https://developer.bestbuy.com/documentation/products-api */
export const bestbuy: SupplierAdapter = {
  id: "bestbuy",
  name: "Best Buy",
  setupUrl: "https://developer.bestbuy.com",
  isConfigured: (env) => Boolean(env.BESTBUY_API_KEY),

  async search(query, env, fetchImpl) {
    // Keyword search must AND terms with "&" inside the parentheses, or Best Buy ORs them.
    const terms = query
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}\p{N}-]/gu, ""))
      .filter(Boolean)
      .map((t) => `search=${encodeURIComponent(t)}`)
      .join("&");
    const params = new URLSearchParams({
      apiKey: env.BESTBUY_API_KEY!,
      format: "json",
      pageSize: "3",
      show: "sku,name,salePrice,regularPrice,url,image,onlineAvailability",
    });
    const res = await fetchImpl(`https://api.bestbuy.com/v1/products(${terms})?${params}`);
    if (!res.ok) throw new SupplierHttpError("bestbuy", res.status, await res.text());
    const body = (await res.json()) as { products?: BestBuyProduct[] };
    return (body.products ?? [])
      .filter((p) => typeof (p.salePrice ?? p.regularPrice) === "number")
      .map((p) => ({
        supplier: "bestbuy" as const,
        title: p.name,
        price: (p.salePrice ?? p.regularPrice)!,
        currency: "USD",
        url: p.url,
        imageUrl: p.image,
        condition: "New",
        inStock: p.onlineAvailability,
      }));
  },
};

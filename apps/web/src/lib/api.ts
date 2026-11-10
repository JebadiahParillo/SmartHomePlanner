// Types mirror apps/api/src/types.ts (kept local so the web bundle doesn't import server code).
export type SupplierId = "google-shopping" | "bestbuy" | "ebay" | "amazon";

export interface SupplierStatus {
  id: SupplierId;
  name: string;
  configured: boolean;
  setupUrl: string;
}

export interface SupplierOffer {
  supplier: SupplierId;
  title: string;
  price: number;
  currency: string;
  url: string;
  imageUrl?: string;
  condition?: string;
  inStock?: boolean;
  seller?: string;
}

export type SupplierResult =
  | { supplier: SupplierId; name: string; status: "ok"; offers: SupplierOffer[]; cached: boolean }
  | { supplier: SupplierId; name: string; status: "not-configured"; setupUrl: string }
  | { supplier: SupplierId; name: string; status: "error"; message: string };

export interface PriceResponse {
  productId: string;
  query: string;
  fetchedAt: string;
  results: SupplierResult[];
}

/** Null means the local price API isn't running. */
export async function fetchSupplierStatus(): Promise<SupplierStatus[] | null> {
  try {
    const res = await fetch("/api/suppliers");
    if (!res.ok) return null;
    return (await res.json()) as SupplierStatus[];
  } catch {
    return null;
  }
}

export async function fetchLivePrices(productId: string, signal?: AbortSignal): Promise<PriceResponse> {
  const res = await fetch(`/api/prices/${encodeURIComponent(productId)}`, { signal });
  if (!res.ok) throw new Error(`Price API returned ${res.status}`);
  return (await res.json()) as PriceResponse;
}

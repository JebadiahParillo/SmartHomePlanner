export type SupplierId = "google-shopping" | "bestbuy" | "ebay" | "amazon";

/** A live listing found at a supplier. Matches are by keyword search, so the title should be checked. */
export interface SupplierOffer {
  supplier: SupplierId;
  title: string;
  price: number;
  currency: string;
  url: string;
  imageUrl?: string;
  condition?: string;
  inStock?: boolean;
  /** Store actually selling it, for aggregators like Google Shopping. */
  seller?: string;
}

export interface SupplierEnv {
  SERPAPI_KEY?: string;
  BESTBUY_API_KEY?: string;
  EBAY_CLIENT_ID?: string;
  EBAY_CLIENT_SECRET?: string;
  EBAY_ENV?: string;
  AMAZON_CREATORS_CLIENT_ID?: string;
  AMAZON_CREATORS_CLIENT_SECRET?: string;
  AMAZON_PARTNER_TAG?: string;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface SupplierAdapter {
  id: SupplierId;
  name: string;
  /** Where to get credentials, shown when the supplier isn't configured. */
  setupUrl: string;
  isConfigured(env: SupplierEnv): boolean;
  search(query: string, env: SupplierEnv, fetchImpl: FetchLike): Promise<SupplierOffer[]>;
}

export type SupplierResult =
  | { supplier: SupplierId; name: string; status: "ok"; offers: SupplierOffer[]; cached: boolean }
  | { supplier: SupplierId; name: string; status: "not-configured"; setupUrl: string }
  | { supplier: SupplierId; name: string; status: "error"; message: string };

export class SupplierHttpError extends Error {
  constructor(
    public supplier: SupplierId,
    public status: number,
    detail: string,
  ) {
    super(`${supplier} HTTP ${status}: ${detail.slice(0, 200)}`);
  }
}

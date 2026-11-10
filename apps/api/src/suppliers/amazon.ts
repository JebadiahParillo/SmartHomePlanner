import { SupplierHttpError, type FetchLike, type SupplierAdapter, type SupplierEnv } from "../types";

/*
 * Amazon Creators API (successor to PA-API 5, US/NA region).
 * Docs: https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/operations/search-items
 * Access needs an accepted Associates account with qualifying sales; starts at 1 request/second.
 */

const TOKEN_URL = "https://api.amazon.com/auth/o2/token";
const SEARCH_URL = "https://creatorsapi.amazon/catalog/v1/searchItems";
const MARKETPLACE = "www.amazon.com";

interface AmazonItem {
  asin: string;
  detailPageURL: string;
  itemInfo?: { title?: { displayValue?: string } };
  images?: { primary?: { medium?: { url?: string } } };
  offersV2?: { listings?: Array<{ price?: { money?: { amount?: number; currency?: string } } }> };
}

let token: { value: string; expiresAt: number; key: string } | null = null;

async function getToken(env: SupplierEnv, fetchImpl: FetchLike): Promise<string> {
  const key = env.AMAZON_CREATORS_CLIENT_ID!;
  if (token && token.key === key && Date.now() < token.expiresAt) return token.value;
  const res = await fetchImpl(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.AMAZON_CREATORS_CLIENT_ID,
      client_secret: env.AMAZON_CREATORS_CLIENT_SECRET,
      scope: "creatorsapi::default",
    }),
  });
  if (!res.ok) throw new SupplierHttpError("amazon", res.status, await res.text());
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, expiresAt: Date.now() + (body.expires_in - 60) * 1000, key };
  return token.value;
}

export const resetAmazonToken = () => {
  token = null;
};

// Creators API starts at 1 TPS; space calls out so a burst of lookups doesn't get throttled.
let nextSlot = 0;
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + 1100;
  if (wait) await new Promise((r) => setTimeout(r, wait));
}
export const resetAmazonThrottle = () => {
  nextSlot = 0;
};

export const amazon: SupplierAdapter = {
  id: "amazon",
  name: "Amazon",
  setupUrl: "https://affiliate-program.amazon.com/creatorsapi/docs/en-us/onboarding/register-for-creators-api",
  isConfigured: (env) =>
    Boolean(env.AMAZON_CREATORS_CLIENT_ID && env.AMAZON_CREATORS_CLIENT_SECRET && env.AMAZON_PARTNER_TAG),

  async search(query, env, fetchImpl) {
    const accessToken = await getToken(env, fetchImpl);
    await throttle();
    const res = await fetchImpl(SEARCH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "x-marketplace": MARKETPLACE,
      },
      body: JSON.stringify({
        partnerTag: env.AMAZON_PARTNER_TAG,
        marketplace: MARKETPLACE,
        keywords: query,
        itemCount: 3,
        resources: ["itemInfo.title", "images.primary.medium", "offersV2.listings.price"],
      }),
    });
    if (!res.ok) throw new SupplierHttpError("amazon", res.status, await res.text());
    const body = (await res.json()) as {
      searchResult?: { items?: AmazonItem[] };
      itemsResult?: { items?: AmazonItem[] };
    };
    // Docs show both wrappers in different examples; accept either.
    const items = body.searchResult?.items ?? body.itemsResult?.items ?? [];
    return items.flatMap((i) => {
      const money = i.offersV2?.listings?.[0]?.price?.money;
      if (typeof money?.amount !== "number") return [];
      return [
        {
          supplier: "amazon" as const,
          title: i.itemInfo?.title?.displayValue ?? i.asin,
          price: money.amount,
          currency: money.currency ?? "USD",
          // Keep the returned URL as-is: it carries the partner tag needed for attribution.
          url: i.detailPageURL,
          imageUrl: i.images?.primary?.medium?.url,
          condition: "New",
          inStock: true,
        },
      ];
    });
  },
};

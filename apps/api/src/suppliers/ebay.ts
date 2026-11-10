import { SupplierHttpError, type FetchLike, type SupplierAdapter, type SupplierEnv } from "../types";

interface EbayItem {
  title: string;
  price?: { value: string; currency: string };
  itemWebUrl: string;
  image?: { imageUrl: string };
  condition?: string;
}

const base = (env: SupplierEnv) =>
  env.EBAY_ENV === "sandbox" ? "https://api.sandbox.ebay.com" : "https://api.ebay.com";

let token: { value: string; expiresAt: number; key: string } | null = null;

/** Application token via OAuth client-credentials grant; cached until a minute before expiry. */
async function getToken(env: SupplierEnv, fetchImpl: FetchLike): Promise<string> {
  const key = `${base(env)}|${env.EBAY_CLIENT_ID}`;
  if (token && token.key === key && Date.now() < token.expiresAt) return token.value;
  const basic = Buffer.from(`${env.EBAY_CLIENT_ID}:${env.EBAY_CLIENT_SECRET}`).toString("base64");
  const res = await fetchImpl(`${base(env)}/identity/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope",
    }).toString(),
  });
  if (!res.ok) throw new SupplierHttpError("ebay", res.status, await res.text());
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, expiresAt: Date.now() + (body.expires_in - 60) * 1000, key };
  return token.value;
}

export const resetEbayToken = () => {
  token = null;
};

/** eBay Browse API item_summary/search: https://developer.ebay.com/api-docs/buy/browse/overview.html */
export const ebay: SupplierAdapter = {
  id: "ebay",
  name: "eBay",
  setupUrl: "https://developer.ebay.com/my/keys",
  isConfigured: (env) => Boolean(env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET),

  async search(query, env, fetchImpl) {
    const accessToken = await getToken(env, fetchImpl);
    const params = new URLSearchParams({
      q: query,
      limit: "3",
      filter: "conditions:{NEW},buyingOptions:{FIXED_PRICE}",
    });
    const res = await fetchImpl(`${base(env)}/buy/browse/v1/item_summary/search?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}`, "X-EBAY-C-MARKETPLACE-ID": "EBAY_US" },
    });
    if (!res.ok) throw new SupplierHttpError("ebay", res.status, await res.text());
    const body = (await res.json()) as { itemSummaries?: EbayItem[] };
    return (body.itemSummaries ?? [])
      .filter((i) => i.price && !Number.isNaN(Number(i.price.value)))
      .map((i) => ({
        supplier: "ebay" as const,
        title: i.title,
        price: Number(i.price!.value),
        currency: i.price!.currency,
        url: i.itemWebUrl,
        imageUrl: i.image?.imageUrl,
        condition: i.condition,
      }));
  },
};

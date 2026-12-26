/** The scheduled price file written by `npm run refresh:prices` (mirrors apps/api/src/snapshot.ts). */
export interface PriceSnapshot {
  generatedAt: string;
  source: string;
  prices: Record<string, { amount: number; seller?: string; url: string; retrievedAt: string }>;
}

/** Null when the site was built without a prices file; the catalog's example prices are used then. */
export async function fetchPriceSnapshot(): Promise<PriceSnapshot | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}prices.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as PriceSnapshot;
    return data && typeof data.prices === "object" ? data : null;
  } catch {
    return null;
  }
}

export const storePriceMap = (s: PriceSnapshot | null): Record<string, number> =>
  Object.fromEntries(Object.entries(s?.prices ?? {}).map(([id, p]) => [id, p.amount]));

/** Where a store price came from: source, seller and date, plus the listing link. Null when the snapshot has none. */
export function storeCaption(s: PriceSnapshot | null, productId: string): { text: string; url: string } | null {
  const p = s?.prices[productId];
  if (!s || !p) return null;
  return { text: [s.source, p.seller, p.retrievedAt].filter(Boolean).join(" · "), url: p.url };
}

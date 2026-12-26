/** The scheduled price file written by `npm run refresh:prices` (mirrors apps/api/src/snapshot.ts). */
export interface PriceSnapshot {
  generatedAt: string;
  source: string;
  prices: Record<string, { amount: number; seller?: string; url: string; retrievedAt: string }>;
}

/**
 * Products whose store listing from the first live refresh (2026-12-26) looked like a different product,
 * a bundle or an accessory, judged from the listing titles. They fall back to the example price.
 * Remove an id once a refresh finds a correct match for it.
 */
export const PRICE_MISMATCHES: Record<string, string> = {
  "echo-4th-gen": "listing is the Echo Auto",
  "echo-dot-5th-gen": "listing is the Kids edition",
  "homepod-2nd-gen": "listing is the HomePod mini",
  "homepod-mini": "used unit at an implausible price",
  "eufy-solocam-s220": "listing is a 2-camera bundle with a wired cam",
  "ha-voice-preview-edition": "listing is Home Assistant Yellow",
  "logitech-circle-view": "listing is a doorbell mount",
  "nest-learning-thermostat-4": "listing is the plain Nest Thermostat",
  "nest-thermostat": "listing is the Thermostat E",
  "ecobee-enhanced": "utility-store price, probably a rebate",
  "ikea-fyrtur": "listing is the Tupplur blind",
  "lutron-caseta-pd5ans": "vague listing shared with another switch",
  "lutron-caseta-pd5wsdv": "vague listing shared with another switch",
  "lutron-caseta-pdfsqn": "listing is a bundle with extras",
  "third-reality-contact": "listing is a smart switch",
  "zooz-zen76": "listing is the ZEN77",
  "zooz-zen77": "listing is the Zen 22",
  "meross-msg100": "listing is not clearly this product",
  "hue-motion-sensor": "listing is the outdoor sensor",
  "hue-white-ambiance-a19": "listing is the White (not Ambiance) bulb",
  "aqara-doorbell-g4-wired": "same listing as the battery G4",
  "nest-doorbell-wired": "listing is the battery doorbell",
  "ge-enbrighten-14287": "listing is a different model number",
  "inovelli-blue-2in1": "listing is the White Series switch",
  "august-wifi-lock": "listing is a bundle with an extra lock",
  "ring-wired-doorbell-pro": "listing is the Pro 2 plug-in adapter",
  "ring-alarm-keypad-gen2": "price far below any real keypad listing",
};

/** The snapshot without the known wrong matches. */
export function withoutMismatches(s: PriceSnapshot): PriceSnapshot {
  return { ...s, prices: Object.fromEntries(Object.entries(s.prices).filter(([id]) => !(id in PRICE_MISMATCHES))) };
}

/** Null when the site was built without a prices file; the catalog's example prices are used then. */
export async function fetchPriceSnapshot(): Promise<PriceSnapshot | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}prices.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as PriceSnapshot;
    return data && typeof data.prices === "object" ? withoutMismatches(data) : null;
  } catch {
    return null;
  }
}

export const storePriceMap = (s: PriceSnapshot | null): Record<string, number> =>
  Object.fromEntries(Object.entries(s?.prices ?? {}).map(([id, p]) => [id, p.amount]));

/** Where a store price came from: source, seller and date, plus the listing link. Null when the snapshot has none. */
export function storeCaption(s: PriceSnapshot | null, productId: string): { text: string; url: string; linkLabel: string } | null {
  const p = s?.prices[productId];
  if (!s || !p) return null;
  const google = /^https?:\/\/(www\.)?google\./.test(p.url);
  return { text: [s.source, p.seller, p.retrievedAt].filter(Boolean).join(" · "), url: p.url, linkLabel: google ? "see on Google Shopping" : "see listing" };
}

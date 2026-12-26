import { defaultCatalog } from "../src/catalog";
import type { Catalog, Home, Product } from "../src/schema";

/** Build a product with sensible defaults; override only what a test cares about. */
export function product(overrides: Partial<Product> & Pick<Product, "id" | "deviceClass">): Product {
  return {
    name: overrides.id,
    brand: "Test",
    protocols: ["matter-wifi"],
    installType: "temporary",
    power: "battery",
    requiresNeutral: false,
    supportsThreeWay: false,
    supportsFourWay: false,
    fit: null,
    requiresBridge: null,
    bridges: [],
    ecosystems: [],
    regions: ["US"],
    actsAsHub: null,
    tier: "mid",
    price: { amount: 10, currency: "USD", isExample: true },
    link: null,
    datasheet: null,
    priceSearch: true,
    running: null,
    matter: null,
    discontinued: false,
    lastVerified: "2026-11-09",
    ...overrides,
  };
}

/** Real ecosystems, hubs, classes and needs; only the products are swapped for test fixtures. */
export function catalogWith(products: Product[]): Catalog {
  return { ...defaultCatalog, products };
}

/** One-room home helper. */
export function oneRoom(
  needs: Home["rooms"][number]["needs"],
  room: Partial<Omit<Home["rooms"][number], "needs">> = {},
  defaults: Home["defaults"] = { installPreference: "temporary", hasNeutral: true },
): Home {
  return { name: "Test home", defaults, rooms: [{ id: "r1", name: "Room", ...room, needs }] };
}

// Switch fixtures used across neutral / 3-way tests.
export const neutralDimmer = product({
  id: "dimmer-needs-neutral",
  deviceClass: "dimmer-switch",
  installType: "permanent",
  power: "mains",
  requiresNeutral: true,
  supportsThreeWay: true,
  protocols: ["wifi"],
  tier: "budget",
  price: { amount: 20, currency: "USD", isExample: true },
});
export const noNeutralDimmer = product({
  id: "dimmer-no-neutral",
  deviceClass: "dimmer-switch",
  installType: "permanent",
  power: "mains",
  requiresNeutral: false,
  supportsThreeWay: false,
  protocols: ["wifi"],
  tier: "mid",
  price: { amount: 40, currency: "USD", isExample: true },
});
export const noNeutral3WayDimmer = product({
  id: "dimmer-no-neutral-3way",
  deviceClass: "dimmer-switch",
  installType: "permanent",
  power: "mains",
  requiresNeutral: false,
  supportsThreeWay: true,
  protocols: ["wifi"],
  tier: "premium",
  price: { amount: 60, currency: "USD", isExample: true },
});
export const wifiBulb = product({
  id: "bulb-wifi",
  deviceClass: "smart-bulb",
  protocols: ["wifi"],
  power: "mains",
  tier: "budget",
  price: { amount: 8, currency: "USD", isExample: true },
});

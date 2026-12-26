import { defaultCatalog, type Home, type Product } from "@shp/engine";

type Owned = NonNullable<Home["owned"]>;

/** Drop the `owned` key entirely when nothing is left, so an empty list never lingers in saved plans and links. */
function withOwned(home: Home, owned: Owned): Home {
  const hubs = owned.hubs ?? [];
  const products = owned.products ?? [];
  const { owned: _drop, ...rest } = home;
  return hubs.length || products.length ? { ...rest, owned: { hubs, products } } : rest;
}

export function toggleOwnedHub(home: Home, hubId: string): Home {
  const hubs = home.owned?.hubs ?? [];
  return withOwned(home, {
    hubs: hubs.includes(hubId) ? hubs.filter((h) => h !== hubId) : [...hubs, hubId],
    products: home.owned?.products ?? [],
  });
}

/** How many of a device the user owns; 0 removes it. */
export function setOwnedProduct(home: Home, productId: string, quantity: number): Home {
  const others = (home.owned?.products ?? []).filter((p) => p.productId !== productId);
  return withOwned(home, {
    hubs: home.owned?.hubs ?? [],
    products: quantity > 0 ? [...others, { productId, quantity: Math.min(quantity, 20) }] : others,
  });
}

export const ownedCount = (home: Home) =>
  (home.owned?.hubs?.length ?? 0) + (home.owned?.products ?? []).reduce((s, p) => s + (p.quantity ?? 1), 0);

/** Products the user can say they own: everything still sold, by brand and name. */
export function ownableProducts(): Product[] {
  return defaultCatalog.products
    .filter((p) => !p.discontinued)
    .sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
}

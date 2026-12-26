import type { Catalog, Ecosystem, Hub, Product, ProtocolId } from "../schema";

/**
 * One way a product can reach an ecosystem. `hubOptions` empty = native (no extra hardware);
 * otherwise any ONE of the listed hubs enables the route.
 */
export interface Route {
  protocol: ProtocolId;
  hubOptions: string[];
}

/**
 * Protocol rule: a product is compatible with an ecosystem if
 *  1. it requires a vendor bridge and that bridge works with the ecosystem, or
 *  2. one of its protocols is supported natively, or via a hub the ecosystem lists, or
 *  3. one of its optional vendor bridges works with the ecosystem.
 * Returns every route, natives first; empty means incompatible.
 */
export function routesFor(product: Product, eco: Ecosystem, catalog: Catalog): Route[] {
  const hubById = new Map<string, Hub>(catalog.hubs.map((h) => [h.id, h]));
  const worksHere = (hubId: string) => hubById.get(hubId)?.worksWith.includes(eco.id) ?? false;
  const bridgeProtocol = (hubId: string): ProtocolId =>
    product.protocols.find((p) => hubById.get(hubId)?.provides.includes(p)) ?? product.protocols[0]!;

  if (product.ecosystems.length > 0 && !product.ecosystems.includes(eco.id)) return [];

  // A speaker that is itself the ecosystem's hub needs no other hub to be reached.
  const selfHub = product.actsAsHub ? hubById.get(product.actsAsHub) : undefined;
  if (selfHub && selfHub.worksWith.includes(eco.id)) return [{ protocol: product.protocols[0]!, hubOptions: [] }];

  if (product.requiresBridge) {
    return worksHere(product.requiresBridge)
      ? [{ protocol: bridgeProtocol(product.requiresBridge), hubOptions: [product.requiresBridge] }]
      : [];
  }

  const native: Route[] = [];
  const viaHub: Route[] = [];
  for (const protocol of product.protocols) {
    const support = eco.protocolSupport[protocol];
    if (!support) continue;
    if (support.mode === "native") native.push({ protocol, hubOptions: [] });
    else {
      const hubOptions = support.hubOptions.filter(worksHere);
      if (hubOptions.length) viaHub.push({ protocol, hubOptions });
    }
  }
  const viaBridge: Route[] = product.bridges
    .filter(worksHere)
    .map((b) => ({ protocol: bridgeProtocol(b), hubOptions: [b] }));

  return [...native, ...viaHub, ...viaBridge];
}

export const isNative = (r: Route) => r.hubOptions.length === 0;

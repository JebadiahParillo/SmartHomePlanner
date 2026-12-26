import { defaultCatalog } from "./catalog";
import { Home as HomeSchema, type Catalog, type Home, type InstallType, type Product, type Tier } from "./schema";
import { physicalCandidates } from "./rules/physical";
import { isNative, routesFor, type Route } from "./rules/protocol";
import { selectHubs, type HubDemand } from "./rules/hubs";
import {
  ELECTRICIAN_MESSAGE,
  type Offering,
  type PlanResult,
  type PlanWarning,
  type RequiredHub,
  type Slot,
  type Via,
} from "./types";

const TIER_ORDER: Tier[] = ["budget", "mid", "premium"];
const MAX_OFFERINGS = 3;
const other = (t: InstallType): InstallType => (t === "temporary" ? "permanent" : "temporary");
const round = (n: number) => Math.round(n * 100) / 100;

interface Candidate {
  product: Product;
  routes: Route[];
}

interface WorkingSlot {
  slot: Slot;
  candidates: Candidate[];
}

/**
 * Turn a home plan into a compatible parts list for one ecosystem.
 * Pure function: same inputs → same output. Throws on an unknown ecosystem or malformed home.
 */
export function plan(homeInput: Home, ecosystemId: string, catalog: Catalog = defaultCatalog): PlanResult {
  const home = HomeSchema.parse(homeInput);
  const eco = catalog.ecosystems.find((e) => e.id === ecosystemId);
  if (!eco) throw new Error(`Unknown ecosystem: ${ecosystemId}`);

  const classById = new Map(catalog.deviceClasses.map((d) => [d.id, d]));
  const needById = new Map(catalog.needs.map((n) => [n.id, n]));
  const hubById = new Map(catalog.hubs.map((h) => [h.id, h]));
  const warnings: PlanWarning[] = [];

  // Owned hubs that work with this ecosystem are free to use; the rest get a plain explanation.
  const ownedHubs: string[] = [];
  for (const id of home.owned?.hubs ?? []) {
    const hub = hubById.get(id);
    if (!hub) continue;
    if (hub.worksWith.includes(eco.id)) ownedHubs.push(id);
    else
      warnings.push({
        code: "OWNED_INCOMPATIBLE",
        severity: "info",
        message: `Your ${hub.name} doesn't work with ${eco.name}, so the plan doesn't use it.`,
      });
  }
  const ownedLeft = new Map<string, number>();
  for (const o of home.owned?.products ?? []) ownedLeft.set(o.productId, (ownedLeft.get(o.productId) ?? 0) + o.quantity);
  const ownedTotal = new Map(ownedLeft);

  const working: WorkingSlot[] = [];

  // 1. Needs → slots → compatible candidates (install, neutral, 3-way, protocol rules).
  for (const room of home.rooms) {
    const hasNeutral = room.hasNeutral ?? home.defaults.hasNeutral;
    room.needs.forEach((hn, i) => {
      const need = needById.get(hn.needId);
      if (!need) throw new Error(`Unknown need: ${hn.needId}`);
      const requested = hn.installPreference ?? room.installPreference ?? home.defaults.installPreference;
      const slotId = `${room.id}:${hn.needId}:${i}`;

      const attempt = (installType: InstallType) => {
        const clsId = installType === "temporary" ? need.temporaryClass : need.permanentClass;
        const cls = clsId ? classById.get(clsId) : undefined;
        if (!cls) return { installType, cls: undefined, physical: [] as Product[], compatible: [] as Candidate[], threeWay: false };
        const threeWay = Boolean(hn.threeWay) && need.allowsThreeWay && cls.isWallSwitch;
        const physical = physicalCandidates(catalog.products, { deviceClass: cls, installType, hasNeutral, threeWay });
        const compatible = physical
          .map((product) => ({ product, routes: routesFor(product, eco, catalog) }))
          .filter((c) => c.routes.length > 0);
        return { installType, cls, physical, compatible, threeWay };
      };

      const first = attempt(requested);
      let chosen = first;
      if (first.compatible.length === 0) {
        const fallback = attempt(other(requested));
        if (fallback.compatible.length > 0) {
          chosen = fallback;
          const why = !first.cls
            ? `"${need.label}" has no ${requested} option`
            : first.physical.length === 0
              ? `no ${requested} ${first.cls.name.toLowerCase()} fits this room's wiring`
              : `no ${requested} ${first.cls.name.toLowerCase()} works with ${eco.name}`;
          warnings.push({
            code: "INSTALL_FALLBACK",
            severity: "warn",
            slotId,
            roomId: room.id,
            message: `${room.name} – ${need.label}: ${why}; using ${fallback.installType} ${fallback.cls!.name.toLowerCase()} instead.`,
          });
        } else {
          const anyPhysical = first.physical.length > 0 || fallback.physical.length > 0;
          warnings.push({
            code: anyPhysical ? "UNSUPPORTED_PROTOCOL" : "NO_MATCH",
            severity: "warn",
            slotId,
            roomId: room.id,
            message: anyPhysical
              ? `${room.name} – ${need.label}: matching products exist, but none work with ${eco.name} in this catalog.`
              : `${room.name} – ${need.label}: no product in the catalog fits these constraints.`,
          });
        }
      }

      const slot: Slot = {
        id: slotId,
        roomId: room.id,
        roomName: room.name,
        needId: need.id,
        needLabel: need.label,
        deviceClass: chosen.cls?.id ?? null,
        deviceClassName: chosen.cls?.name ?? null,
        quantity: hn.quantity,
        requestedInstallType: requested,
        installType: chosen.installType,
        threeWay: chosen.threeWay,
        hasNeutral,
      };
      working.push({ slot, candidates: chosen.compatible });

      if (chosen.compatible.length === 0) return;
      if (hasNeutral === "unknown" && chosen.compatible.some((c) => c.product.requiresNeutral)) {
        warnings.push({
          code: "NEUTRAL_UNKNOWN",
          severity: "warn",
          slotId,
          roomId: room.id,
          message: `${room.name} – ${need.label}: neutral wire unknown. Some options need a neutral; check the switch box before buying.`,
        });
      }
      if (chosen.threeWay) {
        warnings.push({
          code: "THREE_WAY_WIRING",
          severity: "info",
          slotId,
          roomId: room.id,
          message: `${room.name} – ${need.label}: 3-way circuit. Follow the product's 3-way instructions; some need a companion switch or remote at the second location.`,
        });
      }
      if (chosen.installType === "permanent" && chosen.compatible.some((c) => c.product.power === "mains")) {
        warnings.push({
          code: "ELECTRICIAN",
          severity: "warn",
          slotId,
          roomId: room.id,
          message: `${room.name} – ${need.label}: ${ELECTRICIAN_MESSAGE}`,
        });
      }
    });
  }

  // 2. Hubs: slots with no native option demand a hub; pick each hub once.
  const demands: HubDemand[] = working
    .filter((w) => w.candidates.length > 0 && !w.candidates.some((c) => c.routes.some(isNative)))
    .map((w) => ({ slotId: w.slot.id, routes: w.candidates.flatMap((c) => c.routes) }));
  const ownedSet = new Set(ownedHubs);
  const unserved = demands.filter((d) => !d.routes.some((r) => r.hubOptions.some((h) => ownedSet.has(h))));
  const chosenHubs = new Set([...ownedHubs, ...selectHubs(unserved, hubById)]);

  // 3. Offerings: best route per product, then up to one per tier (filled to MAX_OFFERINGS).
  const offerings: Offering[] = [];
  const hubSlots = new Map<string, { slotIds: string[]; protocols: Set<string> }>();

  for (const { slot, candidates } of working) {
    const resolved = candidates.map(({ product, routes }) => {
      const native = routes.find(isNative);
      const satisfied = routes.find((r) => r.hubOptions.some((h) => chosenHubs.has(h)));
      const route = native ?? satisfied ?? routes[0]!;
      const via: Via = isNative(route)
        ? { kind: "native" }
        : { kind: "hub", hubId: route.hubOptions.find((h) => chosenHubs.has(h)) ?? route.hubOptions[0]! };
      return { product, route, via, needsExtraHub: !native && !satisfied, ownedQty: 0 };
    });
    // Hand the user's owned units to the first slots that can use them.
    for (const r of resolved) {
      const left = ownedLeft.get(r.product.id) ?? 0;
      r.ownedQty = Math.min(left, slot.quantity);
      if (r.ownedQty) ownedLeft.set(r.product.id, left - r.ownedQty);
    }
    const byPreference = [...resolved].sort(
      (a, b) =>
        Number(a.needsExtraHub) - Number(b.needsExtraHub) ||
        Number(b.ownedQty > 0) - Number(a.ownedQty > 0) ||
        a.product.price.amount - b.product.price.amount,
    );

    const picked: typeof resolved = [];
    for (const r of byPreference) if (r.ownedQty > 0 && picked.length < MAX_OFFERINGS) picked.push(r);
    for (const tier of TIER_ORDER) {
      const best = byPreference.find((r) => r.product.tier === tier);
      if (best) picked.push(best);
    }
    for (const r of byPreference) {
      if (picked.length >= MAX_OFFERINGS) break;
      if (!picked.includes(r)) picked.push(r);
    }
    // "Not sure" about the neutral: recommend a switch that works either way when one exists.
    const worksEitherWay = (r: (typeof resolved)[number]) => slot.hasNeutral !== "unknown" || !r.product.requiresNeutral;
    const recommended =
      byPreference.find((r) => !r.needsExtraHub && worksEitherWay(r)) ?? byPreference.find((r) => !r.needsExtraHub);
    if (recommended && !picked.includes(recommended)) picked.splice(Math.min(picked.length, MAX_OFFERINGS) - 1, 1, recommended);
    picked.sort(
      (a, b) =>
        TIER_ORDER.indexOf(a.product.tier) - TIER_ORDER.indexOf(b.product.tier) ||
        a.product.price.amount - b.product.price.amount,
    );

    for (const r of picked.slice(0, MAX_OFFERINGS)) {
      const isRec = r === recommended;
      offerings.push({
        slotId: slot.id,
        productId: r.product.id,
        name: r.product.name,
        brand: r.product.brand,
        tier: r.product.tier,
        installType: r.product.installType,
        power: r.product.power,
        unitPrice: r.product.price.amount,
        lineTotal: round(r.product.price.amount * (slot.quantity - r.ownedQty)),
        priceIsExample: r.product.price.isExample,
        protocolUsed: r.route.protocol,
        via: r.via,
        needsExtraHub: r.needsExtraHub,
        requiresNeutral: r.product.requiresNeutral,
        supportsThreeWay: r.product.supportsThreeWay,
        recommended: isRec,
        link: r.product.link,
        datasheet: r.product.datasheet,
        lastVerified: r.product.lastVerified,
        ownedQuantity: r.ownedQty,
      });
      if (isRec && r.via.kind === "hub") {
        const entry = hubSlots.get(r.via.hubId) ?? { slotIds: [], protocols: new Set<string>() };
        entry.slotIds.push(slot.id);
        entry.protocols.add(r.route.protocol);
        hubSlots.set(r.via.hubId, entry);
      }
    }
  }

  // 4. Required hubs: only those a recommended offering actually uses (each listed once).
  const protocolName = new Map(catalog.protocols.map((p) => [p.id, p.name]));
  const requiredHubs: RequiredHub[] = [...chosenHubs]
    .filter((id) => hubSlots.has(id))
    .map((id) => {
      const hub = hubById.get(id)!;
      const use = hubSlots.get(id)!;
      const protos = [...use.protocols].map((p) => protocolName.get(p as never) ?? p).join(", ");
      const owned = ownedSet.has(id);
      return {
        hubId: id,
        name: hub.name,
        kind: hub.kind,
        reason: `${owned ? `Uses your ${hub.name} to connect` : "Connects"} ${protos} devices to ${eco.name} (${use.slotIds.length} item${use.slotIds.length === 1 ? "" : "s"}).`,
        forSlotIds: use.slotIds,
        price: owned ? 0 : hub.price.amount,
        priceIsExample: owned ? false : hub.price.isExample,
        owned,
      };
    });

  // Owned devices the plan could not use: say why.
  for (const [id, total] of ownedTotal) {
    const product = catalog.products.find((p) => p.id === id);
    if (!product) continue;
    const used = total - (ownedLeft.get(id) ?? 0);
    if (used === total) continue;
    if (routesFor(product, eco, catalog).length === 0) {
      warnings.push({
        code: "OWNED_INCOMPATIBLE",
        severity: "info",
        message: `Your ${product.name} doesn't work with ${eco.name}, so the plan doesn't use it.`,
      });
    } else {
      warnings.push({
        code: "OWNED_UNUSED",
        severity: "info",
        message:
          used === 0
            ? `Your ${product.name} isn't needed for anything in this plan.`
            : `You have ${total} × ${product.name} but the plan only needs ${used}.`,
      });
    }
  }

  // 5. Totals.
  const rooms = home.rooms.map((room) => {
    let low = 0, high = 0, recommended = 0;
    for (const { slot } of working.filter((w) => w.slot.roomId === room.id)) {
      const offers = offerings.filter((o) => o.slotId === slot.id);
      if (!offers.length) continue;
      low += Math.min(...offers.map((o) => o.lineTotal));
      high += Math.max(...offers.map((o) => o.lineTotal));
      recommended += offers.find((o) => o.recommended)?.lineTotal ?? 0;
    }
    return { roomId: room.id, roomName: room.name, low: round(low), high: round(high), recommended: round(recommended) };
  });
  const hubsTotal = round(requiredHubs.reduce((s, h) => s + h.price, 0));
  const sum = (k: "low" | "high" | "recommended") => round(rooms.reduce((s, r) => s + r[k], 0) + hubsTotal);

  const slotQty = (id: string) => working.find((w) => w.slot.id === id)!.slot.quantity;

  return {
    ecosystemId: eco.id,
    slots: working.map((w) => w.slot),
    offerings,
    requiredHubs,
    ownedHubs,
    warnings,
    totals: {
      currency: "USD",
      priceIsExample:
        offerings.some((o) => o.priceIsExample && o.ownedQuantity < slotQty(o.slotId)) || requiredHubs.some((h) => h.priceIsExample),
      rooms,
      hubs: hubsTotal,
      home: { low: sum("low"), high: sum("high"), recommended: sum("recommended") },
    },
  };
}

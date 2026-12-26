import { defaultCatalog } from "./catalog";
import { Home as HomeSchema, type Catalog, type RegionId, type Home, type InstallType, type Product, type Tier } from "./schema";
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
  /** Routes into the second ecosystem; empty when the plan has only one. */
  routes2: Route[];
}

interface WorkingSlot {
  slot: Slot;
  candidates: Candidate[];
}

export interface PlanOptions {
  /** Search for the smallest possible set of hubs (never more hubs than the default plan). */
  fewestHubs?: boolean;
  /** A second ecosystem (Matter multi-admin): only products that work in both are offered. */
  secondEcosystemId?: string;
  /** Where the home is. Only products and hubs listed for it are offered. Defaults to the US. */
  region?: RegionId;
}

/**
 * Turn a home plan into a compatible parts list for one ecosystem.
 * Pure function: same inputs → same output. Throws on an unknown ecosystem or malformed home.
 */
export function plan(
  homeInput: Home,
  ecosystemId: string,
  fullCatalog: Catalog = defaultCatalog,
  options: PlanOptions = {},
): PlanResult {
  const region = options.region ?? "US";
  const catalog: Catalog = {
    ...fullCatalog,
    products: fullCatalog.products.filter((p) => p.regions.includes(region)),
    hubs: fullCatalog.hubs.filter((h) => h.regions.includes(region)),
  };
  const home = HomeSchema.parse(homeInput);
  const eco = catalog.ecosystems.find((e) => e.id === ecosystemId);
  if (!eco) throw new Error(`Unknown ecosystem: ${ecosystemId}`);
  const eco2 = options.secondEcosystemId ? catalog.ecosystems.find((e) => e.id === options.secondEcosystemId) : undefined;
  if (options.secondEcosystemId && !eco2) throw new Error(`Unknown ecosystem: ${options.secondEcosystemId}`);
  if (eco2 && eco2.id === eco.id) throw new Error("The second ecosystem must be different from the first.");
  const ecoLabel = eco2 ? `${eco.name} and ${eco2.name}` : eco.name;

  const classById = new Map(catalog.deviceClasses.map((d) => [d.id, d]));
  const needById = new Map(catalog.needs.map((n) => [n.id, n]));
  const hubById = new Map(catalog.hubs.map((h) => [h.id, h]));
  const warnings: PlanWarning[] = [];

  // Owned hubs that work with this ecosystem are free to use; the rest get a plain explanation.
  const ownedHubs: string[] = [];
  const ownedHubs2: string[] = [];
  for (const id of home.owned?.hubs ?? []) {
    const hub = hubById.get(id);
    if (!hub) continue;
    const first = hub.worksWith.includes(eco.id);
    const second = Boolean(eco2) && hub.worksWith.includes(eco2!.id);
    if (first) ownedHubs.push(id);
    if (second) ownedHubs2.push(id);
    if (!first && !second)
      warnings.push({
        code: "OWNED_INCOMPATIBLE",
        severity: "info",
        message: `Your ${hub.name} doesn't work with ${ecoLabel}, so the plan doesn't use it.`,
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
        if (!cls) return { installType, cls: undefined, physical: [] as Product[], compatible: [] as Candidate[], threeWay: false, firstOnly: false };
        const threeWay = Boolean(hn.threeWay || hn.fourWay) && need.allowsThreeWay && cls.isWallSwitch;
        const fourWay = threeWay && Boolean(hn.fourWay);
        const wired = installType === "permanent" && cls.isWallSwitch;
        const physical = physicalCandidates(catalog.products, {
          deviceClass: cls,
          installType,
          hasNeutral,
          threeWay,
          fourWay,
          ...(wired && hn.boxDepth ? { boxDepth: hn.boxDepth } : {}),
          ...(wired && hn.bulbWatts !== undefined ? { bulbWatts: hn.bulbWatts } : {}),
        });
        const routed = physical.map((product) => ({
          product,
          routes: routesFor(product, eco, catalog),
          routes2: eco2 ? routesFor(product, eco2, catalog) : [],
        }));
        const compatible = routed.filter((c) => c.routes.length > 0 && (!eco2 || c.routes2.length > 0));
        const firstOnly = routed.some((c) => c.routes.length > 0);
        return { installType, cls, physical, compatible, threeWay, firstOnly };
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
              : `no ${requested} ${first.cls.name.toLowerCase()} works with ${ecoLabel}`;
          warnings.push({
            code: "INSTALL_FALLBACK",
            severity: "warn",
            slotId,
            roomId: room.id,
            message: `${room.name} – ${need.label}: ${why}; using ${fallback.installType} ${fallback.cls!.name.toLowerCase()} instead.`,
          });
        } else {
          const anyPhysical = first.physical.length > 0 || fallback.physical.length > 0;
          const onlyOne = Boolean(eco2) && (first.firstOnly || fallback.firstOnly);
          warnings.push({
            code: onlyOne ? "UNSUPPORTED_SECOND_ECOSYSTEM" : anyPhysical ? "UNSUPPORTED_PROTOCOL" : "NO_MATCH",
            severity: "warn",
            slotId,
            roomId: room.id,
            message: onlyOne
              ? `${room.name} – ${need.label}: products exist that work with ${eco.name}, but none work with both ${eco.name} and ${eco2!.name} in this catalog. Pick one ecosystem for this item, or add a hub or bridge both support.`
              : anyPhysical
              ? `${room.name} – ${need.label}: matching products exist, but none work with ${ecoLabel} in this catalog.`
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
      const label = `${room.name} – ${need.label}`;
      const wiredSwitch = chosen.installType === "permanent" && Boolean(chosen.cls?.isWallSwitch);
      if (chosen.threeWay && hn.fourWay) {
        warnings.push({
          code: "FOUR_WAY",
          severity: "warn",
          slotId,
          roomId: room.id,
          message: `${label}: three or more switches control this light. Few smart switches handle that, so ask a licensed electrician to confirm the wiring before you buy.`,
        });
      } else if (hn.fourWay && need.allowsThreeWay && first.compatible.length === 0) {
        warnings.push({
          code: "FOUR_WAY",
          severity: "warn",
          slotId,
          roomId: room.id,
          message: `${label}: three or more switches control this light, and no wall switch in this catalog is checked for that, so smart bulbs are suggested. Keep the wall switches on. A licensed electrician can tell you if a wired option exists.`,
        });
      }
      if (wiredSwitch) {
        const unchecked = chosen.compatible.some((c) => !c.product.fit);
        if (hn.boxDepth === "shallow" && chosen.compatible.some((c) => c.product.fit?.deepBox !== false)) {
          warnings.push({
            code: "BOX_DEPTH",
            severity: "warn",
            slotId,
            roomId: room.id,
            message: `${label}: you said the wall box is shallow. Smart switches are bulkier than ordinary ones, so check the maker's stated box depth before buying. If it doesn't fit, a licensed electrician can fit a deeper box.`,
          });
        } else if (!hn.boxDepth) {
          warnings.push({
            code: "BOX_DEPTH_UNKNOWN",
            severity: "info",
            slotId,
            roomId: room.id,
            message: `${label}: wall box depth unknown. Smart switches are bulkier than ordinary ones and may not fit a shallow box. Don't take the switch apart to find out; a licensed electrician can check, or check the maker's stated depth.`,
          });
        }
        if (chosen.cls?.id === "dimmer-switch" && (hn.bulbWatts === undefined || unchecked)) {
          warnings.push({
            code: "LOAD_UNCHECKED",
            severity: "info",
            slotId,
            roomId: room.id,
            message: `${label}: every dimmer has a smallest and a largest bulb load, and low-power LED bulbs can flicker or buzz on one. Compare your bulbs' total power with the maker's stated minimum and maximum.`,
          });
        }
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
  const ownedSet2 = new Set(ownedHubs2);
  const unserved = demands.filter((d) => !d.routes.some((r) => r.hubOptions.some((h) => ownedSet.has(h))));
  const chosenHubs = new Set([...ownedHubs, ...selectHubs(unserved, hubById, { fewest: options.fewestHubs })]);
  const demands2: HubDemand[] = eco2
    ? working
        .filter((w) => w.candidates.length > 0 && !w.candidates.some((c) => c.routes2.some(isNative)))
        .map((w) => ({ slotId: w.slot.id, routes: w.candidates.flatMap((c) => c.routes2) }))
    : [];
  const unserved2 = demands2.filter((d) => !d.routes.some((r) => r.hubOptions.some((h) => ownedSet2.has(h))));
  const chosenHubs2 = new Set([...ownedHubs2, ...selectHubs(unserved2, hubById, { fewest: options.fewestHubs })]);

  // 3. Offerings: best route per product, then up to one per tier (filled to MAX_OFFERINGS).
  const offerings: Offering[] = [];
  const hubSlots = new Map<string, { slotIds: string[]; protocols: Set<string> }>();
  const hubSlots2 = new Map<string, { slotIds: string[]; protocols: Set<string> }>();

  for (const { slot, candidates } of working) {
    const resolved = candidates.map(({ product, routes, routes2 }) => {
      const native = routes.find(isNative);
      const satisfied = routes.find((r) => r.hubOptions.some((h) => chosenHubs.has(h)));
      const route = native ?? satisfied ?? routes[0]!;
      const via: Via = isNative(route)
        ? { kind: "native" }
        : { kind: "hub", hubId: route.hubOptions.find((h) => chosenHubs.has(h)) ?? route.hubOptions[0]! };
      const native2 = routes2.find(isNative);
      const satisfied2 = routes2.find((r) => r.hubOptions.some((h) => chosenHubs2.has(h)));
      const route2 = native2 ?? satisfied2 ?? routes2[0];
      const via2: Via | null = !route2
        ? null
        : isNative(route2)
          ? { kind: "native" }
          : { kind: "hub", hubId: route2.hubOptions.find((h) => chosenHubs2.has(h)) ?? route2.hubOptions[0]! };
      return { product, route, via, route2, via2, needsExtraHub: (!native && !satisfied) || (Boolean(route2) && !native2 && !satisfied2), ownedQty: 0 };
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
    // A speaker that is also a hub the plan needs anyway beats a cheaper one that would leave the hub to buy separately.
    const isNeededHub = (r: (typeof resolved)[number]) => r.product.actsAsHub !== null && chosenHubs.has(r.product.actsAsHub);
    const recommended =
      byPreference.find((r) => !r.needsExtraHub && worksEitherWay(r) && isNeededHub(r)) ??
      byPreference.find((r) => !r.needsExtraHub && worksEitherWay(r)) ??
      byPreference.find((r) => !r.needsExtraHub);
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
        secondProtocolUsed: r.route2?.protocol ?? null,
        secondVia: r.via2,
        needsExtraHub: r.needsExtraHub,
        requiresNeutral: r.product.requiresNeutral,
        supportsThreeWay: r.product.supportsThreeWay,
        actsAsHub: r.product.actsAsHub,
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
      if (isRec && r.via2?.kind === "hub") {
        const entry = hubSlots2.get(r.via2.hubId) ?? { slotIds: [], protocols: new Set<string>() };
        entry.slotIds.push(slot.id);
        entry.protocols.add(r.route2!.protocol);
        hubSlots2.set(r.via2.hubId, entry);
      }
      if (isRec && eco2 && r.route2) {
        const sharedByMatter = [r.route.protocol, r.route2.protocol].every((p) => p === "matter-wifi" || p === "thread");
        warnings.push({
          code: "SECOND_ECOSYSTEM_LIMITS",
          severity: "info",
          slotId: slot.id,
          roomId: slot.roomId,
          message: sharedByMatter
            ? `${slot.roomName} – ${slot.needLabel}: ${r.product.name} is shared through Matter, so ${eco.name} and ${eco2.name} can both control it. Basic controls work in both; extras such as special effects or firmware updates may only be in the maker's own app.`
            : `${slot.roomName} – ${slot.needLabel}: ${r.product.name} connects to ${eco.name} and ${eco2.name} separately, not through Matter. You set it up in each app, and an automation made in one app does not run from the other. Features each app does not support are lost there.`,
        });
      }
    }
  }

  // 4. Required hubs: only those a recommended offering actually uses (each listed once).
  const protocolName = new Map(catalog.protocols.map((p) => [p.id, p.name]));
  const buildHubs = (chosen: Set<string>, uses: Map<string, { slotIds: string[]; protocols: Set<string> }>, forEco: typeof eco): RequiredHub[] =>
    [...chosen]
      .filter((id) => uses.has(id))
      .map((id) => {
        const hub = hubById.get(id)!;
        const use = uses.get(id)!;
        const protos = [...use.protocols].map((p) => protocolName.get(p as never) ?? p).join(", ");
        const count = `${use.slotIds.length} item${use.slotIds.length === 1 ? "" : "s"}`;
        const owned = (forEco === eco ? ownedSet : ownedSet2).has(id);
        // A recommended speaker or display that is this very hub is bought once, in its own line.
        const supplier = working.find((w) => offerings.some((o) => o.slotId === w.slot.id && o.recommended && o.actsAsHub === id));
        const supplierOffer = supplier && offerings.find((o) => o.slotId === supplier.slot.id && o.recommended)!;
        return {
          hubId: id,
          name: hub.name,
          kind: hub.kind,
          forEcosystemId: forEco.id,
          reason: owned
            ? `Uses your ${hub.name} to connect ${protos} devices to ${forEco.name} (${count}).`
            : supplier
            ? `Connects ${protos} devices to ${forEco.name} (${count}). Your ${supplier.slot.roomName} ${supplierOffer!.name} is this hub, so it is counted once, in that room, not bought again.`
            : `Connects ${protos} devices to ${forEco.name} (${count}).`,
          forSlotIds: use.slotIds,
          includedInSlotId: supplier?.slot.id ?? null,
          price: supplier || owned ? 0 : hub.price.amount,
          owned,
          priceIsExample: supplier || owned ? false : hub.price.isExample,
        };
      });
  const requiredHubs: RequiredHub[] = buildHubs(chosenHubs, hubSlots, eco);
  if (eco2) {
    for (const h of buildHubs(chosenHubs2, hubSlots2, eco2)) {
      const same = requiredHubs.find((x) => x.hubId === h.hubId);
      // One box that serves both ecosystems is bought once.
      if (same) same.forSlotIds = [...new Set([...same.forSlotIds, ...h.forSlotIds])];
      else requiredHubs.push(h);
    }
  }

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
    region,
    secondEcosystemId: eco2?.id ?? null,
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

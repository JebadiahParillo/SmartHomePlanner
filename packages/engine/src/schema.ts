import { z } from "zod";

/** ISO calendar date, e.g. "2026-11-09". */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

export const ProtocolId = z.enum(["wifi", "matter-wifi", "homekit-wifi", "thread", "zigbee", "zwave", "vendor-rf"]);
export const RegionId = z.enum(["US", "UK", "EU", "CA"]);
export const InstallType = z.enum(["temporary", "permanent"]);
export const Tier = z.enum(["budget", "mid", "premium"]);
export const Power = z.enum(["mains", "battery", "plug"]);

/** Every price in the sample catalog is a placeholder; `isExample` must be true until real pricing exists. */
export const Price = z.object({
  amount: z.number().nonnegative(),
  currency: z.literal("USD"),
  isExample: z.boolean(),
});

export const Protocol = z.object({
  id: ProtocolId,
  name: z.string(),
  description: z.string().optional(),
});

export const ProtocolSupport = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("native"), note: z.string().optional() }),
  z.object({
    mode: z.literal("hub"),
    /** Hub ids in preference order. Any one of them enables the protocol. */
    hubOptions: z.array(z.string()).min(1),
    note: z.string().optional(),
  }),
]);

export const Ecosystem = z.object({
  id: z.string(),
  name: z.string(),
  /** Protocols not listed here are unsupported by the ecosystem. */
  protocolSupport: z.record(ProtocolId, ProtocolSupport),
});

export const HubKind = z.enum([
  "vendor-bridge",
  "zigbee-coordinator",
  "thread-border-router",
  "zwave-controller",
  "matter-controller",
]);

export const Hub = z.object({
  id: z.string(),
  name: z.string(),
  kind: HubKind,
  provides: z.array(ProtocolId).min(1),
  /** Ecosystems this hub works with. */
  worksWith: z.array(z.string()).min(1),
  price: Price,
  link: z.string().url().nullable(),
  /** False for entries added without checking their specs: the weekly price refresh skips them to save search quota. */
  priceSearch: z.boolean().default(true),
  /** Regions where this hub is sold and safe to use. A region other than US needs a maker source. */
  regions: z.array(RegionId).default(["US"]),
  lastVerified: isoDate,
});

export const DeviceClass = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(["light", "switch", "plug", "sensor", "climate", "lock", "camera", "cover", "energy", "voice", "security"]),
  /** Neutral-wire and 3-way rules apply only to in-wall switches. */
  isWallSwitch: z.boolean(),
  /** Tools and supplies the install needs. Optional ones are nice to have. */
  tools: z.array(z.object({ item: z.string(), optional: z.boolean() })).default([]),
});

export const Need = z.object({
  id: z.string(),
  label: z.string(),
  /** Device class used when the slot resolves to a temporary install; null if no temporary option exists. */
  temporaryClass: z.string().nullable(),
  /** Device class used when the slot resolves to a permanent install; null if no permanent option exists. */
  permanentClass: z.string().nullable(),
  allowsThreeWay: z.boolean(),
});

/**
 * What a product costs or depends on after purchase, taken from the maker's own page.
 * `source` and `checked` are required so a fact can't be added without saying where it came from.
 */
export const RunningInfo = z.object({
  subscription: z.enum(["none", "optional", "required"]).optional(),
  subscriptionNote: z.string().optional(),
  battery: z.string().optional(),
  /** The maker's own statement about replacement; the UI adds no time claims of its own. */
  batteryNote: z.string().optional(),
  cloud: z.enum(["local", "hybrid", "cloud-only"]).optional(),
  /** Cameras and doorbells: where the maker says video can be kept. */
  recording: z.array(z.enum(["sd-card", "hub", "nvr", "nas", "cloud"])).optional(),
  firmware: z.string().optional(),
  source: z.string().url(),
  checked: isoDate,
});

/** Wall-box and load facts, only ever filled from a maker page (source + date required). */
export const FitInfo = z.object({
  /** The maker says it needs a deep wall box. */
  deepBox: z.boolean().optional(),
  /** Smallest and largest total bulb load, in watts, the maker states. */
  minLoadW: z.number().positive().optional(),
  maxLoadW: z.number().positive().optional(),
  source: z.string().url(),
  checked: isoDate,
});

/** Matter support from the maker's own page. `source` and `checked` are required; the version is left out unless the maker states it. */
export const MatterInfo = z.object({
  status: z.enum(["native", "via-update", "via-bridge", "none"]),
  version: z.string().optional(),
  note: z.string().optional(),
  source: z.string().url(),
  checked: isoDate,
});

export const Product = z.object({
  id: z.string(),
  name: z.string(),
  brand: z.string(),
  deviceClass: z.string(),
  protocols: z.array(ProtocolId).min(1),
  installType: InstallType,
  power: Power,
  requiresNeutral: z.boolean(),
  supportsThreeWay: z.boolean(),
  /** The maker says it works where three or more switches control one light. Nothing is assumed. */
  supportsFourWay: z.boolean().default(false),
  /** Wall-box depth and bulb-load facts checked against a maker page. Null until someone checks. */
  fit: FitInfo.nullable().default(null),
  /** Vendor bridge this product cannot work without (e.g. Lutron Caséta → Smart Bridge). */
  requiresBridge: z.string().nullable(),
  /**
   * Optional vendor bridges that can connect this product to ecosystems lacking its protocol
   * (e.g. Hue bulbs → Hue Bridge for Apple Home). Unlike `requiresBridge`, these are a fallback.
   */
  bridges: z.array(z.string()).default([]),
  /** Ecosystems this product is made for. Empty means any ecosystem that supports its protocols. */
  ecosystems: z.array(z.string()).default([]),
  /**
   * A speaker or display that is also this hub (e.g. HomePod mini). Plans count it once: where the plan
   * needs that hub anyway, this product replaces the separate purchase.
   */
  actsAsHub: z.string().nullable().default(null),
  /** Regions where this product is sold and safe to use (voltage, plug, radio band). Non-US needs a datasheet. */
  regions: z.array(RegionId).default(["US"]),
  tier: Tier,
  price: Price,
  link: z.string().url().nullable(),
  /** Manufacturer datasheet, spec sheet or support page the entry was checked against. Null until verified. */
  datasheet: z.string().url().nullable().default(null),
  /** Subscription, battery, cloud and firmware facts checked against a maker page. Null until someone checks. */
  running: RunningInfo.nullable().default(null),
  /** Matter status, version and firmware note checked against a maker page. Null until someone checks. */
  matter: MatterInfo.nullable().default(null),
  /** The maker has stopped selling it. Kept as a record; the planner never recommends it. */
  discontinued: z.boolean().default(false),
  lastVerified: isoDate,
});

export const NeutralState = z.union([z.boolean(), z.literal("unknown")]);

export const HomeNeed = z.object({
  needId: z.string(),
  quantity: z.number().int().positive().default(1),
  threeWay: z.boolean().optional(),
  /** Three or more switches control this light (needs 4-way wiring). Implies threeWay. */
  fourWay: z.boolean().optional(),
  /** Depth of the wall box, only if the person already knows it. Missing means unknown. */
  boxDepth: z.enum(["shallow", "deep"]).optional(),
  /** Total watts of the bulbs on this switch, if known. Missing means unknown. */
  bulbWatts: z.number().positive().optional(),
  installPreference: InstallType.optional(),
  /** Bulb-or-switch helper answers for a light. Advice only; the plan uses installPreference. */
  use: z.enum(["onoff", "colour"]).optional(),
  switchUsed: z.boolean().optional(),
});

export const Room = z.object({
  id: z.string(),
  name: z.string(),
  installPreference: InstallType.optional(),
  hasNeutral: NeutralState.optional(),
  needs: z.array(HomeNeed),
});

/** What the user already has: hub ids, and product ids with how many they own. */
export const Owned = z.object({
  hubs: z.array(z.string()).default([]),
  products: z
    .array(z.object({ productId: z.string(), quantity: z.number().int().positive().default(1) }))
    .default([]),
});

export const Home = z.object({
  name: z.string(),
  owned: Owned.optional(),
  defaults: z.object({
    installPreference: InstallType,
    hasNeutral: NeutralState,
    /** Rent or own. Only preselects defaults and shows reminders; never hides anything. */
    housing: z.enum(["rent", "own"]).optional(),
  }),
  rooms: z.array(Room),
});

export const Catalog = z.object({
  protocols: z.array(Protocol),
  ecosystems: z.array(Ecosystem),
  hubs: z.array(Hub),
  deviceClasses: z.array(DeviceClass),
  needs: z.array(Need),
  products: z.array(Product),
});

export type RegionId = z.infer<typeof RegionId>;
export type ProtocolId = z.infer<typeof ProtocolId>;
export type InstallType = z.infer<typeof InstallType>;
export type Tier = z.infer<typeof Tier>;
export type Power = z.infer<typeof Power>;
export type Price = z.infer<typeof Price>;
export type Protocol = z.infer<typeof Protocol>;
export type ProtocolSupport = z.infer<typeof ProtocolSupport>;
export type Ecosystem = z.infer<typeof Ecosystem>;
export type Hub = z.infer<typeof Hub>;
export type DeviceClass = z.infer<typeof DeviceClass>;
export type Need = z.infer<typeof Need>;
export type RunningInfo = z.infer<typeof RunningInfo>;
export type FitInfo = z.infer<typeof FitInfo>;
export type Product = z.infer<typeof Product>;
export type Owned = z.input<typeof Owned>;
export type NeutralState = z.infer<typeof NeutralState>;
export type HomeNeed = z.input<typeof HomeNeed>;
export type Room = z.input<typeof Room>;
export type Home = z.input<typeof Home>;
export type Catalog = z.infer<typeof Catalog>;

import type { RegionId, InstallType, NeutralState, Power, ProtocolId, Tier, Hub } from "./schema";

export interface Slot {
  id: string;
  roomId: string;
  roomName: string;
  needId: string;
  needLabel: string;
  /** Device class actually used (after any temporary/permanent fallback). Null if nothing matched. */
  deviceClass: string | null;
  deviceClassName: string | null;
  quantity: number;
  /** What the user asked for. */
  requestedInstallType: InstallType;
  /** What the plan resolved to (differs from requested when the engine had to fall back). */
  installType: InstallType;
  /** True when the 3-way rule was applied (requested, allowed by the need, and the device is a wall switch). */
  threeWay: boolean;
  hasNeutral: NeutralState;
}

/** How a product connects to the chosen ecosystem. */
export type Via = { kind: "native" } | { kind: "hub"; hubId: string };

export interface Offering {
  slotId: string;
  productId: string;
  name: string;
  brand: string;
  tier: Tier;
  installType: InstallType;
  /** How the device is powered; only mains-powered permanent installs are wiring jobs. */
  power: Power;
  unitPrice: number;
  lineTotal: number;
  /** Always true for the sample catalog — prices are placeholders, not quotes. */
  priceIsExample: boolean;
  protocolUsed: ProtocolId;
  via: Via;
  /** Protocol used to reach the second ecosystem; null when the plan has only one ecosystem. */
  secondProtocolUsed: ProtocolId | null;
  /** How the product reaches the second ecosystem; null when the plan has only one ecosystem. */
  secondVia: Via | null;
  /** True if this offering needs a hub that is NOT in `requiredHubs` (i.e. choosing it adds a hub). */
  needsExtraHub: boolean;
  requiresNeutral: boolean;
  supportsThreeWay: boolean;
  /** Set when this speaker or display is also a hub (e.g. HomePod mini): the hub's id. */
  actsAsHub: string | null;
  /** The engine's default pick for this slot. Exactly one per slot that has offerings. */
  recommended: boolean;
  link: string | null;
  /** Manufacturer datasheet or spec page, when the entry has been verified against one. */
  datasheet: string | null;
  lastVerified: string;
  /** How many of the slot's units the user already owns (they cost nothing). */
  ownedQuantity: number;
}

export interface RequiredHub {
  hubId: string;
  name: string;
  kind: Hub["kind"];
  /** The ecosystem this hub was added for. A hub that serves both is listed once, under the first. */
  forEcosystemId: string;
  reason: string;
  forSlotIds: string[];
  /** Set when a recommended speaker or display in the plan is this hub: the slot that supplies it. Its price is then 0. */
  includedInSlotId: string | null;
  price: number;
  priceIsExample: boolean;
  /** The user already has this hub; `price` is 0 then. */
  owned: boolean;
}

export type WarningCode =
  | "ELECTRICIAN"
  | "NEUTRAL_UNKNOWN"
  | "NO_MATCH"
  | "INSTALL_FALLBACK"
  | "THREE_WAY_WIRING"
  | "FOUR_WAY"
  | "BOX_DEPTH"
  | "BOX_DEPTH_UNKNOWN"
  | "LOAD_UNCHECKED"
  | "UNSUPPORTED_PROTOCOL"
  | "UNSUPPORTED_SECOND_ECOSYSTEM"
  | "SECOND_ECOSYSTEM_LIMITS"
  | "OWNED_INCOMPATIBLE"
  | "OWNED_UNUSED";

export interface PlanWarning {
  code: WarningCode;
  severity: "info" | "warn";
  slotId?: string;
  roomId?: string;
  message: string;
}

export interface Range {
  low: number;
  high: number;
  /** Sum of the recommended offerings. */
  recommended: number;
}

export interface Totals {
  currency: "USD";
  priceIsExample: boolean;
  rooms: Array<{ roomId: string; roomName: string } & Range>;
  hubs: number;
  /** Rooms plus hubs. */
  home: Range;
}

export interface PlanResult {
  ecosystemId: string;
  /** The region the plan was made for. */
  region: RegionId;
  /** The second ecosystem when the plan serves two at once (Matter multi-admin); null otherwise. */
  secondEcosystemId: string | null;
  slots: Slot[];
  offerings: Offering[];
  requiredHubs: RequiredHub[];
  /** Hubs the user owns that work with this ecosystem (whether or not the plan uses them). */
  ownedHubs: string[];
  warnings: PlanWarning[];
  totals: Totals;
}

export const ELECTRICIAN_MESSAGE = "Permanent electrical work — may require a licensed electrician.";

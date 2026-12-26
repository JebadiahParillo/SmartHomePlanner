import type { Product, ProtocolId } from "./schema";

/** Where a fact comes from: the maker's page, our reading of the wireless standard, or nobody has checked. */
export type Basis = "maker" | "inferred" | "unchecked";

export interface RunningFacts {
  cloud: { value: "local" | "hybrid" | "cloud-only" | "unknown"; basis: Basis; note: string };
  subscription: { value: "none" | "optional" | "required" | "unknown"; basis: Basis; note: string };
  /** Null for products that aren't battery-powered. */
  battery: { type: string | null; basis: Basis; note: string } | null;
  firmware: string | null;
  source: string | null;
  checked: string | null;
}

/** Standards where the device talks to a hub or your own network rather than the maker's servers. */
const LOCAL_PROTOCOLS: ProtocolId[] = ["zigbee", "zwave", "thread", "matter-wifi", "homekit-wifi", "vendor-rf"];

/** What stops working or costs extra after the purchase. Anything not in the catalog is labelled, never guessed. */
export function runningFacts(product: Product, protocolUsed: ProtocolId): RunningFacts {
  const r = product.running;

  const cloud: RunningFacts["cloud"] = r?.cloud
    ? { value: r.cloud, basis: "maker", note: "From the maker's page." }
    : LOCAL_PROTOCOLS.includes(protocolUsed)
      ? { value: "local", basis: "inferred", note: "Likely keeps working without internet through your hub or home network. Inferred from the wireless standard, not checked with the maker." }
      : { value: "unknown", basis: "unchecked", note: "Plain Wi-Fi devices often rely on the maker's servers. Not checked." };

  const subscription: RunningFacts["subscription"] = r?.subscription
    ? { value: r.subscription, basis: "maker", note: r.subscriptionNote ?? "" }
    : { value: "unknown", basis: "unchecked", note: "Subscription needs not checked." };

  const battery: RunningFacts["battery"] =
    product.power !== "battery"
      ? null
      : r?.battery
        ? { type: r.battery, basis: "maker", note: r.batteryNote ?? "" }
        : { type: null, basis: "unchecked", note: "Battery type and replacement schedule not checked." };

  return { cloud, subscription, battery, firmware: r?.firmware ?? null, source: r?.source ?? null, checked: r?.checked ?? null };
}

export interface RunningSummary {
  devices: number;
  local: number;
  notLocal: number;
  batteryDevices: number;
  subscriptionsNamed: number;
  subscriptionsUnchecked: number;
}

/** Counts across a plan, by device. Deliberately has no money field: ongoing costs stay out of the one-time total. */
export function summarizeRunning(rows: Array<{ quantity: number; facts: RunningFacts }>): RunningSummary {
  const s: RunningSummary = { devices: 0, local: 0, notLocal: 0, batteryDevices: 0, subscriptionsNamed: 0, subscriptionsUnchecked: 0 };
  for (const { quantity: q, facts } of rows) {
    s.devices += q;
    if (facts.cloud.value === "local") s.local += q;
    else s.notLocal += q;
    if (facts.battery) s.batteryDevices += q;
    if (facts.subscription.value === "optional" || facts.subscription.value === "required") s.subscriptionsNamed += q;
    if (facts.subscription.basis === "unchecked") s.subscriptionsUnchecked += q;
  }
  return s;
}

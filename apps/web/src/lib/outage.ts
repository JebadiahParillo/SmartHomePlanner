import { defaultCatalog, runningFacts, type Basis, type PlanResult } from "@shp/engine";
import type { PickSummary } from "./picks";

const products = new Map(defaultCatalog.products.map((p) => [p.id, p]));
const classes = new Map(defaultCatalog.deviceClasses.map((d) => [d.id, d]));

export interface OutageRow {
  slotId: string;
  productId: string;
  deviceClass: string;
  category: string;
  roomName: string;
  productName: string;
  quantity: number;
  internet: "keeps" | "partial" | "stops" | "unchecked";
  /** Where the internet fact comes from. Only "maker" has been confirmed with the maker's page. */
  internetBasis: Basis;
  /** Battery devices keep running in a power cut; mains and plug-in devices don't. From the catalog's power field. */
  power: "keeps" | "stops";
}

export interface OutageView {
  rows: OutageRow[];
  internet: { keeps: OutageRow[]; partial: OutageRow[]; stops: OutageRow[]; unchecked: OutageRow[] };
  power: { keeps: OutageRow[]; stops: OutageRow[] };
  /** Hubs in the plan. They plug into the wall, so they go down with the power. */
  hubsNeedingPower: string[];
  /** Leak sensors and smoke/CO alarms: a device that is offline can't tell your phone. */
  alerting: OutageRow[];
  lockNotes: Array<{ slotId: string; text: string }>;
}

/**
 * What a plan keeps doing with no internet, and with no power. Every fact comes from a catalog field
 * (cloud use, power source) and carries its basis; nothing here has a price, so the one-time total is untouched.
 */
export function outageView(result: PlanResult, summary: PickSummary): OutageView {
  const rows: OutageRow[] = [];
  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    const product = pick && products.get(pick.offering.productId);
    if (!pick || !product) continue;
    const facts = runningFacts(product, pick.offering.protocolUsed);
    const category = classes.get(product.deviceClass)?.category ?? "";
    // Cameras and doorbells: recording, clips and alerts commonly go through the maker's cloud even on a local protocol.
    const cloud = category === "camera" && facts.cloud.basis !== "maker" ? "unknown" : facts.cloud.value;
    rows.push({
      slotId: slot.id,
      productId: product.id,
      deviceClass: product.deviceClass,
      category,
      roomName: slot.roomName,
      productName: pick.offering.name,
      quantity: slot.quantity,
      internet: cloud === "local" ? "keeps" : cloud === "hybrid" ? "partial" : cloud === "cloud-only" ? "stops" : "unchecked",
      internetBasis: facts.cloud.basis,
      power: product.power === "battery" ? "keeps" : "stops",
    });
  }
  const by = (f: (r: OutageRow) => boolean) => rows.filter(f);
  const lockNotes = by((r) => r.category === "lock").map((r) => ({
    slotId: r.slotId,
    text: `${r.productName} (${r.roomName}): keep a working key or another way in. Whether this lock has a key override, and what it does when its battery dies, is not checked: look it up before you buy.`,
  }));
  return {
    rows,
    internet: {
      keeps: by((r) => r.internet === "keeps"),
      partial: by((r) => r.internet === "partial"),
      stops: by((r) => r.internet === "stops"),
      unchecked: by((r) => r.internet === "unchecked"),
    },
    power: { keeps: by((r) => r.power === "keeps"), stops: by((r) => r.power === "stops") },
    hubsNeedingPower: summary.hubs.map((h) => h.name),
    alerting: by((r) => r.deviceClass === "leak-sensor" || r.deviceClass === "smoke-co-alarm"),
    lockNotes,
  };
}

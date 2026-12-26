import { describe, expect, it } from "vitest";
import { defaultCatalog, plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { outageView } from "./outage";

const lockHome = {
  ...sampleHome,
  rooms: [{ id: "hall", name: "Hall", installPreference: "temporary" as const, hasNeutral: "unknown" as const, needs: [
    { needId: "door-lock", quantity: 1 },
    { needId: "leak-detection", quantity: 1 },
    { needId: "smoke-co-alarm", quantity: 1 },
  ] }],
};
const build = (eco = "apple-home", home = sampleHome) => {
  const result = plan(home, eco);
  return { result, summary: choosePicks(result, 1, {}, {}) };
};
const products = new Map(defaultCatalog.products.map((p) => [p.id, p]));

describe("outageView", () => {
  it("puts every picked device in exactly one internet group and one power group", () => {
    const { result, summary } = build("google-home");
    const v = outageView(result, summary);
    const rows = v.rows.length;
    expect(rows).toBe(summary.picks.size);
    const net = v.internet.keeps.length + v.internet.partial.length + v.internet.stops.length + v.internet.unchecked.length;
    expect(net).toBe(rows);
    expect(v.power.keeps.length + v.power.stops.length).toBe(rows);
  });

  it("takes power from the catalog: battery devices keep running, mains and plug devices stop", () => {
    const { result, summary } = build();
    const v = outageView(result, summary);
    for (const r of v.power.keeps) expect(products.get(r.productId)!.power).toBe("battery");
    for (const r of v.power.stops) expect(products.get(r.productId)!.power).not.toBe("battery");
  });

  it("never says 'checked' for an internet fact that was inferred", () => {
    const { result, summary } = build();
    const v = outageView(result, summary);
    for (const r of v.rows) {
      const p = products.get(r.productId)!;
      if (!p.running?.cloud) expect(r.internetBasis).not.toBe("maker");
    }
    expect(v.internet.keeps.some((r) => r.internetBasis === "inferred")).toBe(true);
  });

  it("lists the picked hubs as needing backup power, and adds no price", () => {
    const { result, summary } = build();
    const v = outageView(result, summary);
    expect(v.hubsNeedingPower).toEqual(summary.hubs.map((h) => h.name));
    expect(JSON.stringify(v)).not.toMatch(/price|\$/i);
  });

  it("gives a manual-fallback note for each lock, and none when there is no lock", () => {
    const { result, summary } = build();
    const v = outageView(result, summary);
    const locks = v.rows.filter((r) => r.category === "lock");
    expect(v.lockNotes.length).toBe(locks.length);
    for (const n of v.lockNotes) expect(n.text).toMatch(/not checked|check/i);
  });

  it("with a lock in the plan, says what to do by hand and that the key override is not checked", () => {
    const { result, summary } = build("apple-home", lockHome);
    const v = outageView(result, summary);
    expect(v.lockNotes.length).toBeGreaterThan(0);
    expect(v.lockNotes[0]!.text).toMatch(/key/i);
    expect(v.lockNotes[0]!.text).toMatch(/not checked/i);
    expect(v.alerting.length).toBeGreaterThan(0);
  });

  it("does not call a camera or doorbell 'keeps working' on an inferred basis: recording and alerts often use the maker's cloud", () => {
    const { result, summary } = build();
    const v = outageView(result, summary);
    const cams = v.rows.filter((r) => r.category === "camera");
    expect(cams.length).toBeGreaterThan(0);
    for (const r of cams) if (r.internetBasis !== "maker") expect(r.internet).toBe("unchecked");
  });

  it("lists alarms and leak sensors that cannot alert you when they are offline", () => {
    const { result, summary } = build();
    const v = outageView(result, summary);
    for (const r of v.alerting) expect(["leak-sensor", "smoke-co-alarm"]).toContain(r.deviceClass);
  });
});

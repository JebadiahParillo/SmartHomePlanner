import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { sampleHome } from "../src/sample-home";
import { defaultCatalog } from "../src/catalog";

const productById = new Map(defaultCatalog.products.map((p) => [p.id, p]));
const slotOf = (r: ReturnType<typeof plan>, id: string) => r.slots.find((s) => s.id === id)!;
const offersFor = (r: ReturnType<typeof plan>, slotId: string) => r.offerings.filter((o) => o.slotId === slotId);

describe.each(["home-assistant", "apple-home", "google-home", "amazon-alexa", "smartthings"])("sample home in %s", (eco) => {
  const r = plan(sampleHome, eco);

  it("has a slot for every need and 2–3 offerings for each", () => {
    expect(r.slots).toHaveLength(11);
    for (const s of r.slots) {
      const n = offersFor(r, s.id).length;
      expect(n, s.id).toBeGreaterThanOrEqual(1);
      expect(n, s.id).toBeLessThanOrEqual(3);
    }
    // Most slots should have real choice.
    expect(r.slots.filter((s) => offersFor(r, s.id).length >= 2).length).toBeGreaterThanOrEqual(8);
  });

  it("the no-neutral 3-way living-room light only gets no-neutral, 3-way switches", () => {
    const s = slotOf(r, "living:dimmable-ceiling-light:0");
    expect(s).toMatchObject({ installType: "permanent", threeWay: true, hasNeutral: false });
    for (const o of offersFor(r, s.id)) {
      const p = productById.get(o.productId)!;
      expect(p.requiresNeutral).toBe(false);
      expect(p.supportsThreeWay).toBe(true);
    }
  });

  it("flags permanent electrical work and the 3-way / unknown-neutral cases", () => {
    const codes = r.warnings.map((w) => `${w.code}@${w.slotId}`);
    expect(codes).toContain("ELECTRICIAN@living:dimmable-ceiling-light:0");
    expect(codes).toContain("ELECTRICIAN@living:thermostat:2");
    expect(codes).toContain("ELECTRICIAN@garage:ceiling-light-onoff:2");
    expect(codes).toContain("ELECTRICIAN@living:video-doorbell:3");
    expect(codes).toContain("THREE_WAY_WIRING@living:dimmable-ceiling-light:0");
    expect(codes).toContain("NEUTRAL_UNKNOWN@garage:ceiling-light-onoff:2");
    expect(r.warnings.filter((w) => w.code === "ELECTRICIAN").every((w) => /licensed electrician/.test(w.message))).toBe(true);
  });

  it("every recommended offering is usable with the listed hubs", () => {
    const hubIds = new Set(r.requiredHubs.map((h) => h.hubId));
    for (const o of r.offerings.filter((o) => o.recommended)) {
      expect(o.needsExtraHub).toBe(false);
      if (o.via.kind === "hub") expect(hubIds).toContain(o.via.hubId);
    }
  });

  it("lists each hub once and totals add up", () => {
    const ids = r.requiredHubs.map((h) => h.hubId);
    expect(new Set(ids).size).toBe(ids.length);
    const roomSum = (k: "low" | "high" | "recommended") => r.totals.rooms.reduce((s, x) => s + x[k], 0);
    expect(r.totals.home.recommended).toBeCloseTo(roomSum("recommended") + r.totals.hubs, 2);
    expect(r.totals.home.low).toBeLessThanOrEqual(r.totals.home.recommended);
    expect(r.totals.home.recommended).toBeLessThanOrEqual(r.totals.home.high);
    expect(r.totals.priceIsExample).toBe(true);
  });
});

describe("sample home hub choices", () => {
  const hubs = (eco: string) => plan(sampleHome, eco).requiredHubs.map((h) => h.hubId).sort();

  it("Home Assistant: a single Zigbee coordinator covers the Zigbee switch and sensors", () => {
    expect(hubs("home-assistant")).toEqual(["hub-ha-zbt1"]);
  });

  it("Apple Home: HomePod mini for Matter/Thread plus the Lutron bridge for the no-neutral 3-way dimmer", () => {
    expect(hubs("apple-home")).toEqual(["hub-homepod-mini", "hub-lutron-caseta-bridge"]);
  });

  it("Google Home: Nest Hub for Thread sensors plus the Lutron bridge", () => {
    expect(hubs("google-home")).toEqual(["hub-lutron-caseta-bridge", "hub-nest-hub-2"]);
  });
});

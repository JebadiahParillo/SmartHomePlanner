import { describe, expect, it } from "vitest";
import { defaultCatalog, plan, sampleHome } from "@shp/engine";
import { compareEcosystems, INFERRED_ECOSYSTEMS } from "./ecosystemCompare";
import { picksFor } from "./hubVariants";

const base = { home: sampleHome, ecosystemId: "apple-home", fewestHubs: true, tier: 1, overrides: {}, livePrices: {}, storePrices: {} };

describe("compareEcosystems", () => {
  it("has one column per ecosystem in the catalog, the current one flagged", () => {
    const cols = compareEcosystems(base);
    expect(cols.map((c) => c.ecosystemId)).toEqual(defaultCatalog.ecosystems.map((e) => e.id));
    expect(cols.filter((c) => c.current).map((c) => c.ecosystemId)).toEqual(["apple-home"]);
  });

  it("shows the total you get after switching, for every hub choice and tier", () => {
    for (const fewestHubs of [true, false]) {
      for (const tier of [0, 1, 2]) {
        const cols = compareEcosystems({ ...base, fewestHubs, tier });
        for (const c of cols.filter((x) => !x.current)) {
          // Switching resets manual picks, so the plan after switching has none.
          const after = picksFor(sampleHome, c.ecosystemId, fewestHubs, tier, {}, {}, {});
          expect(c.total).toBe(after.total);
          expect(c.hubs.map((h) => h.hubId).sort()).toEqual(after.hubs.map((h) => h.hubId).sort());
        }
      }
    }
  });

  it("uses the prices you typed or the store's, like the plan does", () => {
    const id = defaultCatalog.products[0]!.id;
    const a = compareEcosystems({ ...base, livePrices: { [id]: 1 } });
    for (const c of a.filter((x) => !x.current)) {
      expect(c.total).toBe(picksFor(sampleHome, c.ecosystemId, true, 1, {}, { [id]: 1 }, {}).total);
    }
  });

  it("keeps your manual picks only for the ecosystem you are in now", () => {
    const result = plan(sampleHome, "apple-home", defaultCatalog, { fewestHubs: true });
    const slot = result.slots.find((s) => result.offerings.filter((o) => o.slotId === s.id).length > 1)!;
    const alt = result.offerings.filter((o) => o.slotId === slot.id).at(-1)!;
    const overrides = { [slot.id]: alt.productId };
    const cols = compareEcosystems({ ...base, overrides });
    const cur = cols.find((c) => c.current)!;
    expect(cur.total).toBe(picksFor(sampleHome, "apple-home", true, 1, overrides, {}, {}).total);
  });

  it("lists items that do not fit instead of hiding them, and the total leaves them out", () => {
    const cols = compareEcosystems(base);
    for (const c of cols) {
      const result = plan(sampleHome, c.ecosystemId, defaultCatalog, { fewestHubs: true });
      const unfit = result.slots.filter((s) => !result.offerings.some((o) => o.slotId === s.id));
      expect(c.unsupported.map((u) => u.slotId).sort()).toEqual(unfit.map((s) => s.id).sort());
      for (const u of c.unsupported) expect(u.label).toMatch(/ – /);
    }
  });

  it("lists an item no product can do, with the reason, and leaves its cost out of the total", () => {
    // Keep only products that use a protocol Apple Home does not support, so Apple can't do them but others can.
    const apple = defaultCatalog.ecosystems.find((e) => e.id === "apple-home")!;
    const onlyForeign = defaultCatalog.products.filter((p) => p.protocols.every((x) => !(x in apple.protocolSupport)) && p.bridges.length === 0 && !p.requiresBridge);
    expect(onlyForeign.length).toBeGreaterThan(0);
    const cls = defaultCatalog.deviceClasses.find((d) => d.id === onlyForeign[0]!.deviceClass)!;
    const need = defaultCatalog.needs.find((n) => n.permanentClass === cls.id || n.temporaryClass === cls.id)!;
    const catalog = { ...defaultCatalog, products: onlyForeign };
    const home = { ...sampleHome, rooms: [{ id: "r", name: "Den", needs: [{ needId: need.id, quantity: 1, installPreference: onlyForeign[0]!.installType }] }] };
    const cols = compareEcosystems({ ...base, home, catalog });
    const a = cols.find((c) => c.ecosystemId === "apple-home")!;
    expect(a.unsupported).toEqual([{ slotId: expect.any(String), label: `Den – ${need.label}`, reason: "Nothing in the catalog works with Apple Home" }]);
    expect(a.total).toBe(0);
    expect(cols.some((c) => c.unsupported.length === 0 && c.total > 0)).toBe(true);
  });

  it("says when no product fits at all", () => {
    const catalog = { ...defaultCatalog, products: [] };
    const cols = compareEcosystems({ ...base, catalog });
    for (const c of cols) {
      expect(c.unsupported.length).toBeGreaterThan(0);
      expect(c.unsupported.every((u) => u.reason === "No product in the catalog fits")).toBe(true);
    }
  });

  it("marks Alexa and SmartThings fit as inferred, not confirmed", () => {
    const cols = compareEcosystems(base);
    expect(INFERRED_ECOSYSTEMS).toEqual(["amazon-alexa", "smartthings"]);
    for (const c of cols) expect(c.inferred).toBe(INFERRED_ECOSYSTEMS.includes(c.ecosystemId));
  });

  it("flags totals that use example prices", () => {
    expect(compareEcosystems(base).every((c) => c.exampleOnly)).toBe(true);
  });
});

describe("exclusions", () => {
  it("are left out of every column, so totals match the plan on screen", () => {
    const bans = { products: [], brands: ["Lutron"] };
    const plain = compareEcosystems(base);
    const banned = compareEcosystems({ ...base, bans });
    expect(banned).toHaveLength(plain.length);
    expect(banned.map((c) => c.total)).not.toEqual(plain.map((c) => c.total));
  });
});

describe("comparison with a second ecosystem", () => {
  it("prices every column for both apps, and leaves the second out of its own column", () => {
    const base = { home: sampleHome, ecosystemId: "apple-home", fewestHubs: true, tier: 1, overrides: {}, livePrices: {}, storePrices: {} };
    const one = compareEcosystems(base);
    const two = compareEcosystems({ ...base, secondEcosystemId: "amazon-alexa" });
    const col = (cols: typeof one, id: string) => cols.find((c) => c.ecosystemId === id)!;
    expect(col(two, "google-home").total).not.toBe(col(one, "google-home").total);
    // In its own column the second ecosystem is the plan's only app, so it prices as before.
    expect(col(two, "amazon-alexa").total).toBe(col(one, "amazon-alexa").total);
  });
});

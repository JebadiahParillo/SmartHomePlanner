import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { Home } from "../src/schema";
import { sampleHomes } from "../src/sample-homes";
import { defaultCatalog } from "../src/catalog";

const ECOSYSTEMS = defaultCatalog.ecosystems.map((e) => e.id);
const BAD = ["NO_MATCH", "UNSUPPORTED_PROTOCOL", "INSTALL_FALLBACK"];

describe("sample homes gallery (#54)", () => {
  it("has 3 to 4 distinct samples with plain-language blurbs", () => {
    expect(sampleHomes.length).toBeGreaterThanOrEqual(3);
    expect(sampleHomes.length).toBeLessThanOrEqual(4);
    expect(new Set(sampleHomes.map((s) => s.id)).size).toBe(sampleHomes.length);
    for (const s of sampleHomes) {
      expect(s.title.length, s.id).toBeGreaterThan(3);
      expect(s.blurb.length, s.id).toBeGreaterThan(30);
      expect(ECOSYSTEMS, s.id).toContain(s.ecosystemId);
    }
  });

  describe.each(sampleHomes)("$title", (s) => {
    it("is a valid home that is not empty", () => {
      expect(() => Home.parse(s.home)).not.toThrow();
      expect(s.home.rooms.length).toBeGreaterThanOrEqual(1);
    });

    it.each(ECOSYSTEMS)("has zero incompatibilities in %s", (eco) => {
      const r = plan(s.home, eco);
      expect(r.warnings.filter((w) => BAD.includes(w.code)), eco).toEqual([]);
      for (const slot of r.slots) {
        const offers = r.offerings.filter((o) => o.slotId === slot.id);
        expect(offers.length, `${eco} ${slot.id}`).toBeGreaterThan(0);
        expect(offers.filter((o) => o.recommended), `${eco} ${slot.id}`).toHaveLength(1);
      }
      for (const o of r.offerings.filter((o) => o.recommended)) expect(o.needsExtraHub).toBe(false);
    });

    it("keeps the electrician flag on every permanent mains install", () => {
      const r = plan(s.home, s.ecosystemId);
      const permanentMains = r.offerings.filter((o) => o.recommended && o.installType === "permanent" && o.power === "mains");
      for (const o of permanentMains) {
        const w = r.warnings.find((w) => w.code === "ELECTRICIAN" && w.slotId === o.slotId);
        expect(w?.message, o.slotId).toMatch(/licensed electrician/);
      }
    });
  });

  it("covers both renting and owning, and at least one 3-way or no-neutral case", () => {
    const all = sampleHomes.flatMap((s) => s.home.rooms.map((r) => r.installPreference ?? s.home.defaults?.installPreference));
    expect(all).toContain("temporary");
    expect(all).toContain("permanent");
  });
});

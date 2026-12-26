import { describe, expect, it } from "vitest";
import { sampleHome } from "@shp/engine";
import { picksFor } from "./hubVariants";
import { decodeShare, encodeShare, type SharedPlan } from "./share";

const shared: SharedPlan = {
  home: sampleHome,
  ecosystemId: "home-assistant",
  tier: 1,
  fewestHubs: true,
  overrides: { "living:dimmable-ceiling-light:0": "lutron-caseta-pd6wcl" },
};

const total = (s: SharedPlan) => picksFor(s.home, s.ecosystemId, s.fewestHubs, s.tier, s.overrides, {}, {}).total;

describe("share links", () => {
  it("round-trips a plan to the same total", async () => {
    const code = await encodeShare(shared);
    const back = await decodeShare(code);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.plan).toEqual(shared);
    expect(total(back.plan)).toBe(total(shared));
  });

  it("carries the hub choice, and a link without one opens as before", async () => {
    const off = await decodeShare(await encodeShare({ ...shared, fewestHubs: false }));
    expect(off.ok && off.plan.fewestHubs).toBe(false);
    const { fromParts } = await import("./share");
    const old = fromParts({ h: shared.home, e: shared.ecosystemId, t: 1, o: {} });
    expect(old.ok && old.plan.fewestHubs).toBe(false);
  });

  it("stays short enough to paste in chat", async () => {
    expect((await encodeShare(shared)).length).toBeLessThan(1000);
  });

  it("uses only characters that are safe in a URL hash", async () => {
    expect(await encodeShare(shared)).toMatch(/^[A-Za-z0-9_.-]+$/);
  });

  it.each([
    ["empty", ""],
    ["garbage", "not-a-plan"],
    ["unknown version", "p9.AAAA"],
    ["corrupt data", "p1.AAAAAAAA"],
  ])("rejects a %s link with a friendly message", async (_n, code) => {
    const r = await decodeShare(code);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/link/i);
  });

  it("rejects a link naming an ecosystem or device that does not exist", async () => {
    const badEco = await decodeShare(await encodeShare({ ...shared, ecosystemId: "nope" }));
    expect(badEco.ok).toBe(false);
    const badNeed = await decodeShare(
      await encodeShare({ ...shared, home: { ...sampleHome, rooms: [{ id: "a", name: "A", needs: [{ needId: "nope", quantity: 1 }] }] } }),
    );
    expect(badNeed.ok).toBe(false);
  });

  it("clamps a bad tier instead of failing", async () => {
    const r = await decodeShare(await encodeShare({ ...shared, tier: 7 }));
    expect(r.ok && r.plan.tier).toBe(2);
  });

  describe("exclusions travel with the plan", () => {
    const banned: SharedPlan = { ...shared, overrides: {}, bans: { products: [], brands: ["Lutron"] } };

    it("round-trips, so the person opening the link sees the same products and total", async () => {
      const back = await decodeShare(await encodeShare(banned));
      expect(back.ok).toBe(true);
      if (!back.ok) return;
      expect(back.plan.bans).toEqual(banned.bans);
      const bansOf = (s: SharedPlan) => s.bans ?? { products: [], brands: [] };
      const withBans = (s: SharedPlan) => picksFor(s.home, s.ecosystemId, s.fewestHubs, s.tier, s.overrides, {}, {}, bansOf(s));
      expect(withBans(back.plan).total).toBe(withBans(banned).total);
      expect([...withBans(back.plan).picks.values()].some((p) => p.offering.brand === "Lutron")).toBe(false);
    });

    it("opens without exclusions from an older link, and drops junk", async () => {
      const { fromParts } = await import("./share");
      const old = fromParts({ h: shared.home, e: shared.ecosystemId, t: 1, o: {} });
      expect(old.ok && old.plan.bans).toBeUndefined();
      const junk = fromParts({ h: shared.home, e: shared.ecosystemId, t: 1, o: {}, b: { products: [1, "tapo-s505"], brands: "x" } });
      expect(junk.ok && junk.plan.bans).toEqual({ products: ["tapo-s505"], brands: [] });
    });
  });
});

describe("second ecosystem travels with the plan", () => {
  const two: SharedPlan = { ...shared, overrides: {}, ecosystemId: "apple-home", secondEcosystemId: "amazon-alexa" };

  it("round-trips, so the link opens to the same total", async () => {
    const back = await decodeShare(await encodeShare(two));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.plan.secondEcosystemId).toBe("amazon-alexa");
    const t = (s: SharedPlan) => picksFor(s.home, s.ecosystemId, s.fewestHubs, s.tier, s.overrides, {}, {}, undefined, s.secondEcosystemId).total;
    expect(t(back.plan)).toBe(t(two));
  });

  it("opens an older link with one ecosystem, and drops a bad or repeated second", async () => {
    const { fromParts } = await import("./share");
    const base = { h: shared.home, e: "apple-home", t: 1, o: {} };
    const old = fromParts(base);
    expect(old.ok && old.plan.secondEcosystemId).toBeUndefined();
    const same = fromParts({ ...base, s: "apple-home" });
    expect(same.ok && same.plan.secondEcosystemId).toBeUndefined();
    const junk = fromParts({ ...base, s: "nope" });
    expect(junk.ok && junk.plan.secondEcosystemId).toBeUndefined();
  });
});

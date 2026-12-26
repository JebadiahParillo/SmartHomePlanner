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
});

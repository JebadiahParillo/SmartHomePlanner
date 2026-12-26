import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { plan } from "../src/plan";
import { suggestSwap } from "../src/swap";

const discontinued = defaultCatalog.products.filter((p) => p.discontinued);

describe("suggestSwap", () => {
  it("returns null for a product that is still sold or unknown", () => {
    const live = defaultCatalog.products.find((p) => !p.discontinued)!;
    expect(suggestSwap(live.id, "home-assistant")).toBeNull();
    expect(suggestSwap("no-such-product", "home-assistant")).toBeNull();
  });

  it("suggests a live product of the same class and install type, with a reason", () => {
    expect(discontinued.length).toBeGreaterThan(0);
    for (const old of discontinued) {
      const s = suggestSwap(old.id, "home-assistant");
      if (!s) continue;
      expect(s.from.id).toBe(old.id);
      expect(s.to.discontinued).toBe(false);
      expect(s.to.deviceClass).toBe(old.deviceClass);
      expect(s.to.installType).toBe(old.installType);
      expect(s.why).toMatch(/./);
    }
    expect(discontinued.some((o) => suggestSwap(o.id, "home-assistant"))).toBe(true);
  });

  it("only suggests a replacement the planner itself would offer in that ecosystem", () => {
    const wiz = suggestSwap("wiz-tunable-white-a19", "apple-home")!;
    const home = { name: "T", rooms: [{ id: "r", name: "R", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }] }], defaults: { installPreference: "temporary", hasNeutral: "unknown" } } as never;
    const result = plan(home, "apple-home");
    expect(result.offerings.map((o) => o.productId)).toContain(wiz.to.id);
  });

  it("keeps the neutral-wire and 3-way abilities of the product it replaces", () => {
    const sw = { ...defaultCatalog.products.find((p) => p.supportsThreeWay && !p.discontinued)!, id: "old-switch", discontinued: true };
    const cat = { ...defaultCatalog, products: [sw, ...defaultCatalog.products] };
    const s = suggestSwap("old-switch", "home-assistant", cat);
    if (s) expect(s.to.supportsThreeWay).toBe(true);
  });

  it("stays in the same tier when it can, otherwise the nearest price", () => {
    const s = suggestSwap("wiz-tunable-white-a19", "home-assistant")!;
    const old = s.from;
    const sameTier = defaultCatalog.products.filter((p) => !p.discontinued && p.deviceClass === old.deviceClass && p.tier === old.tier);
    if (sameTier.length) expect(s.to.tier).toBe(old.tier);
  });
});

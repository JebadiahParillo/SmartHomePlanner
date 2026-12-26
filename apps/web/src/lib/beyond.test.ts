import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { beyondThePrice, localSwaps } from "./beyond";

const build = (eco = "apple-home") => {
  const result = plan(sampleHome, eco);
  return { result, summary: choosePicks(result, 1, {}, {}) };
};

describe("beyondThePrice", () => {
  it("has one row per picked slot and never changes the one-time total", () => {
    const { result, summary } = build();
    const before = summary.total;
    const b = beyondThePrice(result, summary);
    expect(b.rows.map((r) => r.slotId).sort()).toEqual([...summary.picks.keys()].sort());
    expect(summary.total).toBe(before);
    expect(b.summary.devices).toBe(result.slots.filter((s) => summary.picks.has(s.id)).reduce((n, s) => n + s.quantity, 0));
  });

  it("states that no subscription fact has been checked when none has", () => {
    const { result, summary } = build();
    const b = beyondThePrice(result, summary);
    expect(b.summary.subscriptionsNamed + b.summary.subscriptionsUnchecked).toBe(b.summary.devices);
  });
});

describe("localSwaps", () => {
  it("only offers a swap to an alternative that is local, for a pick that is not", () => {
    const { result, summary } = build("google-home");
    const b = beyondThePrice(result, summary);
    const swaps = localSwaps(result, summary);
    for (const [slotId, productId] of swaps) {
      expect(b.rows.find((r) => r.slotId === slotId)!.facts.cloud.value).not.toBe("local");
      const o = result.offerings.find((x) => x.slotId === slotId && x.productId === productId)!;
      expect(o).toBeDefined();
    }
  });
});

describe("localSwaps applied", () => {
  it("turns a not-local pick into a local one in at least one ecosystem", () => {
    let swapped = 0;
    for (const eco of ["apple-home", "google-home", "amazon-alexa", "smartthings", "home-assistant"]) {
      const result = plan(sampleHome, eco);
      const base = choosePicks(result, 1, {}, {});
      const swaps = localSwaps(result, base);
      const after = beyondThePrice(result, choosePicks(result, 1, Object.fromEntries(swaps), {}));
      swapped += swaps.size;
      for (const slotId of swaps.keys()) expect(after.rows.find((r) => r.slotId === slotId)!.facts.cloud.value).toBe("local");
    }
    expect(swapped).toBeGreaterThan(0);
  });
});

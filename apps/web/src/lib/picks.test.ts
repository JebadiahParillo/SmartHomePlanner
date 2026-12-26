import { describe, expect, it } from "vitest";
import { plan, sampleHome, type Home } from "@shp/engine";
import { choosePicks } from "./picks";

const result = plan(sampleHome, "home-assistant");

describe("choosePicks", () => {
  it("at budget preference matches the engine's recommended picks and total", () => {
    const s = choosePicks(result, 0, {}, {});
    for (const o of result.offerings.filter((o) => o.recommended)) {
      expect(s.picks.get(o.slotId)!.offering.productId).toBe(o.productId);
    }
    expect(s.total).toBeCloseTo(result.totals.home.recommended, 2);
    expect(s.hubs.every((h) => !h.extra)).toBe(true);
  });

  it("moves toward premium without adding hubs when possible", () => {
    const budget = choosePicks(result, 0, {}, {});
    const premium = choosePicks(result, 2, {}, {});
    expect(premium.total).toBeGreaterThan(budget.total);
    expect(premium.hubs.filter((h) => h.extra)).toEqual([]);
  });

  it("honors a manual pick and adds its extra hub", () => {
    const slot = "living:dimmable-ceiling-light:0";
    const s = choosePicks(result, 0, { [slot]: "lutron-caseta-pd6wcl" }, {});
    expect(s.picks.get(slot)!.offering.productId).toBe("lutron-caseta-pd6wcl");
    expect(s.hubs).toContainEqual(expect.objectContaining({ hubId: "hub-lutron-caseta-bridge", extra: true }));
  });

  it("uses an applied live price", () => {
    const s0 = choosePicks(result, 0, {}, {});
    const pick = [...s0.picks.values()][0]!;
    const s = choosePicks(result, 0, {}, { [pick.offering.productId]: 1 });
    const p = s.picks.get(pick.slotId)!;
    expect(p.live).toBe(true);
    expect(p.unitPrice).toBe(1);
  });

  it("uses store prices from the snapshot, and your own price wins over them", () => {
    const slot = result.slots[0]!.id;
    const productId = result.offerings.find((o) => o.slotId === slot && o.recommended)!.productId;
    const store = choosePicks(result, 0, {}, {}, { [productId]: 1.23 });
    expect(store.picks.get(slot)).toMatchObject({ unitPrice: 1.23, priceSource: "store", live: true });
    const mine = choosePicks(result, 0, {}, { [productId]: 4.56 }, { [productId]: 1.23 });
    expect(mine.picks.get(slot)).toMatchObject({ unitPrice: 4.56, priceSource: "yours" });
    expect(choosePicks(result, 0, {}, {}).picks.get(slot)!.priceSource).toBe("example");
  });
});

describe("choosePicks with a speaker that is also a hub (#39)", () => {
  const home: Home = {
    name: "Test",
    defaults: { installPreference: "temporary", hasNeutral: false },
    rooms: [{ id: "living", name: "Living room", needs: [{ needId: "voice-speaker" }, { needId: "door-window-open" }] }],
  };
  const apple = plan(home, "apple-home");
  const speakerSlot = "living:voice-speaker:0";

  it("counts the hub once when the recommended speaker is the hub", () => {
    const s = choosePicks(apple, 0, {}, {});
    const hub = s.hubs.find((h) => h.hubId === "hub-homepod-mini")!;
    expect(hub).toMatchObject({ price: 0, coveredBy: "Apple HomePod mini" });
    expect(s.total).toBeCloseTo(apple.totals.home.recommended, 2);
  });

  it("buys the hub separately when you pick a speaker that is not a hub", () => {
    const s = choosePicks(apple, 0, { [speakerSlot]: "homepod-2nd-gen" }, {});
    const hub = s.hubs.find((h) => h.hubId === "hub-homepod-mini")!;
    expect(hub).toMatchObject({ price: 99, coveredBy: null });
  });
});

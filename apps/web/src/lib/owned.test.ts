import { describe, expect, it } from "vitest";
import { plan } from "@shp/engine";
import { emptyHome, homeFromKit, KITS } from "./wizard";
import { ownableProducts, setOwnedProduct, toggleOwnedHub, ownedCount } from "./owned";
import { choosePicks } from "./picks";
import { plainNotes } from "./notes";
import { decodeShare, encodeShare } from "./share";

describe("owned helpers", () => {
  it("toggles a hub on and off", () => {
    const on = toggleOwnedHub(emptyHome(), "hub-homepod-mini");
    expect(on.owned?.hubs).toEqual(["hub-homepod-mini"]);
    expect(toggleOwnedHub(on, "hub-homepod-mini").owned).toBeUndefined();
  });

  it("sets, changes and removes an owned device", () => {
    let h = setOwnedProduct(emptyHome(), "x", 2);
    expect(h.owned?.products).toEqual([{ productId: "x", quantity: 2 }]);
    h = setOwnedProduct(h, "x", 3);
    expect(h.owned?.products).toEqual([{ productId: "x", quantity: 3 }]);
    expect(setOwnedProduct(h, "x", 0).owned).toBeUndefined();
  });

  it("counts what is owned and lists only products still sold", () => {
    expect(ownedCount(setOwnedProduct(toggleOwnedHub(emptyHome(), "a"), "b", 2))).toBe(3);
    expect(ownableProducts().length).toBeGreaterThan(10);
  });

  it("a kit keeps what you own", () => {
    const owned = toggleOwnedHub(emptyHome(), "hub-homepod-mini");
    expect(homeFromKit(KITS[0]!, owned.owned).owned?.hubs).toEqual(["hub-homepod-mini"]);
  });

  it("survives a share link", async () => {
    const home = toggleOwnedHub(homeFromKit(KITS[0]!), "hub-homepod-mini");
    const d = await decodeShare(await encodeShare({ home, ecosystemId: "apple-home", tier: 1, fewestHubs: false, overrides: {} }));
    expect(d.ok && d.plan.home.owned?.hubs).toEqual(["hub-homepod-mini"]);
  });
});

describe("owned in the plan view", () => {
  const home = toggleOwnedHub(homeFromKit(KITS[0]!), "hub-homepod-mini");
  const base = plan(homeFromKit(KITS[0]!), "apple-home");
  const result = plan(home, "apple-home");

  it("owned hubs cost nothing and are marked owned", () => {
    const s = choosePicks(result, 1, {}, {});
    const hub = s.hubs.find((h) => h.hubId === "hub-homepod-mini");
    if (hub) expect(hub).toMatchObject({ owned: true, price: 0 });
    expect(s.total).toBeLessThanOrEqual(choosePicks(base, 1, {}, {}).total);
  });

  it("owned devices drop out of the line total", () => {
    const first = base.offerings.find((o) => o.recommended)!;
    const h2 = setOwnedProduct(homeFromKit(KITS[0]!), first.productId, 99);
    const r = plan(h2, "apple-home");
    const s = choosePicks(r, 1, { [first.slotId]: first.productId }, {});
    expect(s.picks.get(first.slotId)).toMatchObject({ lineTotal: 0, ownedQuantity: expect.any(Number) });
  });

  it("an incompatible owned hub becomes a note", () => {
    const r = plan(toggleOwnedHub(homeFromKit(KITS[0]!), "hub-ha-zbt1"), "apple-home");
    expect(plainNotes(r).find((n) => n.code === "OWNED_INCOMPATIBLE")?.items[0]).toMatch(/doesn't work with Apple Home/);
  });
});

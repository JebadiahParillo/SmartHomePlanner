import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { catalogWith, oneRoom, product } from "./fixtures";
import type { Home } from "../src/schema";

const thread = product({ id: "t-sensor", deviceClass: "contact-sensor", protocols: ["thread"] });
const wifiPlug = product({ id: "wifi-plug", name: "Wifi plug", deviceClass: "smart-plug", protocols: ["wifi"], power: "plug", price: { amount: 12, currency: "USD", isExample: true } });
const zigbeePlug = product({ id: "zb-plug", name: "Zigbee plug", deviceClass: "smart-plug", protocols: ["zigbee"], power: "plug" });

const withOwned = (home: Home, owned: NonNullable<Home["owned"]>): Home => ({ ...home, owned });

describe("already own", () => {
  it("changes nothing when the user owns nothing", () => {
    const home = oneRoom([{ needId: "door-window-open" }]);
    const a = plan(home, "apple-home", catalogWith([thread]));
    const b = plan(withOwned(home, { hubs: [], products: [] }), "apple-home", catalogWith([thread]));
    expect(b).toEqual(a);
  });

  it("reuses an owned hub: it is listed as owned and costs nothing", () => {
    const home = withOwned(oneRoom([{ needId: "door-window-open", quantity: 2 }]), { hubs: ["hub-homepod-mini"], products: [] });
    const r = plan(home, "apple-home", catalogWith([thread]));
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-homepod-mini"]);
    expect(r.requiredHubs[0]).toMatchObject({ owned: true, price: 0 });
    expect(r.requiredHubs[0]!.reason).toContain("your");
    expect(r.totals.hubs).toBe(0);
    expect(r.totals.home.recommended).toBe(20);
  });

  it("prefers the owned hub over buying another that would also work", () => {
    const home = withOwned(oneRoom([{ needId: "door-window-open" }]), { hubs: ["hub-apple-tv-4k"], products: [] });
    const r = plan(home, "apple-home", catalogWith([thread]));
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-apple-tv-4k"]);
    expect(r.requiredHubs[0]!.owned).toBe(true);
  });

  it("explains an owned hub that does not work with the chosen app, and still buys one", () => {
    const home = withOwned(oneRoom([{ needId: "door-window-open" }]), { hubs: ["hub-ha-zbt1"], products: [] });
    const r = plan(home, "apple-home", catalogWith([thread]));
    const w = r.warnings.find((x) => x.code === "OWNED_INCOMPATIBLE");
    expect(w?.message).toMatch(/doesn't work with Apple Home/i);
    expect(r.requiredHubs.every((h) => !h.owned)).toBe(true);
    expect(r.totals.hubs).toBeGreaterThan(0);
  });

  it("uses an owned device, recommends it, and leaves it out of the total", () => {
    const home = withOwned(oneRoom([{ needId: "lamp-control", quantity: 2 }]), { hubs: [], products: [{ productId: "wifi-plug", quantity: 1 }] });
    const r = plan(home, "home-assistant", catalogWith([wifiPlug, { ...wifiPlug, id: "cheap", name: "Cheap plug", price: { amount: 3, currency: "USD", isExample: true } }]));
    const own = r.offerings.find((o) => o.productId === "wifi-plug")!;
    expect(own).toMatchObject({ ownedQuantity: 1, recommended: true, lineTotal: 12 });
    expect(r.offerings.find((o) => o.productId === "cheap")!.ownedQuantity).toBe(0);
    expect(r.totals.home.recommended).toBe(12);
  });

  it("an owned device that covers the whole slot costs zero", () => {
    const home = withOwned(oneRoom([{ needId: "lamp-control", quantity: 2 }]), { hubs: [], products: [{ productId: "wifi-plug", quantity: 5 }] });
    const r = plan(home, "home-assistant", catalogWith([wifiPlug]));
    expect(r.offerings[0]).toMatchObject({ ownedQuantity: 2, lineTotal: 0 });
    expect(r.totals.home.recommended).toBe(0);
  });

  it("explains an owned device that does not work with the chosen app", () => {
    const home = withOwned(oneRoom([{ needId: "lamp-control" }]), { hubs: [], products: [{ productId: "wifi-plug", quantity: 1 }] });
    const noWifi = product({ id: "wifi-plug", name: "Wifi plug", deviceClass: "smart-plug", protocols: ["vendor-rf"], power: "plug" });
    const r = plan(home, "apple-home", catalogWith([noWifi, product({ id: "ok", deviceClass: "smart-plug", power: "plug" })]));
    const w = r.warnings.find((x) => x.code === "OWNED_INCOMPATIBLE");
    expect(w?.message).toContain("Wifi plug");
    expect(w?.message).toMatch(/doesn't work with Apple Home/i);
    expect(r.offerings.every((o) => o.ownedQuantity === 0)).toBe(true);
    expect(r.offerings.find((o) => o.recommended)!.lineTotal).toBe(10);
  });

  it("says so when an owned device is not needed anywhere in the plan", () => {
    const home = withOwned(oneRoom([{ needId: "door-window-open" }]), { hubs: [], products: [{ productId: "wifi-plug", quantity: 1 }] });
    const r = plan(home, "home-assistant", catalogWith([wifiPlug, zigbeePlug, product({ id: "c", deviceClass: "contact-sensor", protocols: ["wifi"] })]));
    expect(r.warnings.find((x) => x.code === "OWNED_UNUSED")?.message).toContain("Wifi plug");
  });

  it("an owned device that needs a hub keeps its hub in the plan", () => {
    const home = withOwned(oneRoom([{ needId: "lamp-control" }]), { hubs: [], products: [{ productId: "zb-plug", quantity: 1 }] });
    const r = plan(home, "home-assistant", catalogWith([zigbeePlug]));
    expect(r.offerings[0]).toMatchObject({ ownedQuantity: 1, lineTotal: 0 });
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-ha-zbt1"]);
  });
});

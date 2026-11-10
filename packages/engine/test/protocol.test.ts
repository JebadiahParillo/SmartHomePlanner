import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { plan } from "../src/plan";
import { routesFor } from "../src/rules/protocol";
import { catalogWith, oneRoom, product } from "./fixtures";

const eco = (id: string) => defaultCatalog.ecosystems.find((e) => e.id === id)!;

describe("protocol rule", () => {
  it("routes natively when the ecosystem supports the protocol directly", () => {
    const p = product({ id: "x", deviceClass: "smart-plug", protocols: ["matter-wifi"] });
    expect(routesFor(p, eco("home-assistant"), defaultCatalog)).toEqual([{ protocol: "matter-wifi", hubOptions: [] }]);
  });

  it("routes via the ecosystem's hub options when the protocol needs a hub", () => {
    const p = product({ id: "x", deviceClass: "contact-sensor", protocols: ["zigbee"] });
    expect(routesFor(p, eco("home-assistant"), defaultCatalog)).toEqual([
      { protocol: "zigbee", hubOptions: ["hub-ha-zbt1", "hub-sonoff-zbdongle-e"] },
    ]);
  });

  it("lists native routes before hub routes", () => {
    const p = product({ id: "x", deviceClass: "smart-plug", protocols: ["zigbee", "wifi"] });
    const routes = routesFor(p, eco("home-assistant"), defaultCatalog);
    expect(routes[0]).toEqual({ protocol: "wifi", hubOptions: [] });
  });

  it("is incompatible when the ecosystem lacks the protocol and there is no bridge", () => {
    const p = product({ id: "x", deviceClass: "smart-plug", protocols: ["zwave"] });
    expect(routesFor(p, eco("apple-home"), defaultCatalog)).toEqual([]);
  });

  it("uses a required vendor bridge if it works with the ecosystem", () => {
    const p = product({ id: "x", deviceClass: "dimmer-switch", protocols: ["vendor-rf"], requiresBridge: "hub-lutron-caseta-bridge" });
    expect(routesFor(p, eco("apple-home"), defaultCatalog)).toEqual([
      { protocol: "vendor-rf", hubOptions: ["hub-lutron-caseta-bridge"] },
    ]);
  });

  it("never routes natively around a required bridge", () => {
    const p = product({ id: "x", deviceClass: "smart-plug", protocols: ["wifi"], requiresBridge: "hub-lutron-caseta-bridge" });
    const routes = routesFor(p, eco("home-assistant"), defaultCatalog);
    expect(routes).toHaveLength(1);
    expect(routes[0]!.hubOptions).toEqual(["hub-lutron-caseta-bridge"]);
  });

  it("falls back to an optional vendor bridge (Hue bulb in Apple Home)", () => {
    const p = product({ id: "x", deviceClass: "smart-bulb", protocols: ["zigbee"], bridges: ["hub-hue-bridge"] });
    expect(routesFor(p, eco("apple-home"), defaultCatalog)).toEqual([{ protocol: "zigbee", hubOptions: ["hub-hue-bridge"] }]);
  });

  it("plan() reports UNSUPPORTED_PROTOCOL when products exist but none are compatible", () => {
    const c = catalogWith([product({ id: "zw", deviceClass: "contact-sensor", protocols: ["zwave"] })]);
    const r = plan(oneRoom([{ needId: "door-window-open" }]), "google-home", c);
    expect(r.offerings).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toContain("UNSUPPORTED_PROTOCOL");
  });

  it("plan() reports NO_MATCH when nothing fits physically", () => {
    const r = plan(oneRoom([{ needId: "door-window-open" }]), "home-assistant", catalogWith([]));
    expect(r.warnings.map((w) => w.code)).toEqual(["NO_MATCH"]);
  });

  it("throws on an unknown ecosystem", () => {
    expect(() => plan(oneRoom([]), "smartthings")).toThrow(/Unknown ecosystem/);
  });
});

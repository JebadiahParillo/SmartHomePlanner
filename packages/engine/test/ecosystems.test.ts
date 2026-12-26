import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { plan } from "../src/plan";
import { routesFor } from "../src/rules/protocol";
import { catalogWith, oneRoom, product } from "./fixtures";

const eco = (id: string) => defaultCatalog.ecosystems.find((e) => e.id === id)!;
const hubIds = (r: ReturnType<typeof plan>) => r.requiredHubs.map((h) => h.hubId);

describe("Amazon Alexa", () => {
  it("routes Wi-Fi cloud devices natively", () => {
    const p = product({ id: "x", deviceClass: "smart-plug", protocols: ["wifi"] });
    expect(routesFor(p, eco("amazon-alexa"), defaultCatalog)).toEqual([{ protocol: "wifi", hubOptions: [] }]);
  });

  it("uses an Echo with built-in Zigbee for a Zigbee sensor", () => {
    const p = product({ id: "z", deviceClass: "contact-sensor", protocols: ["zigbee"] });
    const r = plan(oneRoom([{ needId: "door-window-open" }]), "amazon-alexa", catalogWith([p]));
    expect(hubIds(r)).toHaveLength(1);
    expect(["hub-echo-4th-gen", "hub-echo-hub"]).toContain(hubIds(r)[0]);
  });

  it("uses an Echo as Thread border router for a Thread sensor", () => {
    const p = product({ id: "t", deviceClass: "contact-sensor", protocols: ["thread"] });
    const r = plan(oneRoom([{ needId: "door-window-open" }]), "amazon-alexa", catalogWith([p]));
    expect(hubIds(r)).toHaveLength(1);
    expect(["hub-echo-4th-gen", "hub-echo-hub"]).toContain(hubIds(r)[0]);
  });

  it("does not support Z-Wave or HomeKit-only devices", () => {
    const zw = product({ id: "zw", deviceClass: "smart-plug", protocols: ["zwave"] });
    const hk = product({ id: "hk", deviceClass: "smart-plug", protocols: ["homekit-wifi"] });
    expect(routesFor(zw, eco("amazon-alexa"), defaultCatalog)).toEqual([]);
    expect(routesFor(hk, eco("amazon-alexa"), defaultCatalog)).toEqual([]);
  });

  it("adds the Hue Bridge for a Hue bulb when the Echo is not wanted", () => {
    const hue = product({ id: "h", deviceClass: "smart-bulb", protocols: ["zigbee"], bridges: ["hub-hue-bridge"] });
    expect(routesFor(hue, eco("amazon-alexa"), defaultCatalog).map((r) => r.hubOptions)).toContainEqual(["hub-hue-bridge"]);
  });
});

describe("SmartThings", () => {
  it("routes Wi-Fi cloud devices natively", () => {
    const p = product({ id: "x", deviceClass: "smart-plug", protocols: ["wifi"] });
    expect(routesFor(p, eco("smartthings"), defaultCatalog)).toEqual([{ protocol: "wifi", hubOptions: [] }]);
  });

  it("needs a hub with a Z-Wave radio for a Z-Wave plug, and the Station is not one", () => {
    const p = product({ id: "zw", deviceClass: "smart-plug", protocols: ["zwave"] });
    const r = plan(oneRoom([{ needId: "lamp-control" }]), "smartthings", catalogWith([p]));
    expect(hubIds(r)).toEqual(["hub-aeotec-smart-home-hub"]);
  });

  it("uses the SmartThings hub for Zigbee and Thread", () => {
    const z = product({ id: "z", deviceClass: "contact-sensor", protocols: ["zigbee"] });
    const t = product({ id: "t", deviceClass: "motion-sensor", protocols: ["thread"] });
    const r = plan(oneRoom([{ needId: "door-window-open" }, { needId: "motion-detection" }]), "smartthings", catalogWith([z, t]));
    expect(hubIds(r)).toHaveLength(1);
    expect(["hub-smartthings-station", "hub-aeotec-smart-home-hub"]).toContain(hubIds(r)[0]);
  });

  it("does not support HomeKit-only devices", () => {
    const hk = product({ id: "hk", deviceClass: "smart-plug", protocols: ["homekit-wifi"] });
    expect(routesFor(hk, eco("smartthings"), defaultCatalog)).toEqual([]);
  });
});

describe("new hubs", () => {
  it("only work with their own ecosystem", () => {
    const h = (id: string) => defaultCatalog.hubs.find((x) => x.id === id)!;
    expect(h("hub-echo-4th-gen").worksWith).toEqual(["amazon-alexa"]);
    expect(h("hub-smartthings-station").worksWith).toEqual(["smartthings"]);
  });
});

describe("every starter-kit-sized home plans in the new ecosystems", () => {
  it.each(["amazon-alexa", "smartthings"])("%s has devices for the common needs", (id) => {
    for (const need of ["lamp-control", "door-window-open", "indoor-camera", "outdoor-camera", "video-doorbell", "door-lock"]) {
      const r = plan(oneRoom([{ needId: need }]), id);
      expect(r.offerings.length, `${id}/${need}`).toBeGreaterThan(0);
    }
  });
});

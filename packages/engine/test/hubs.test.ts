import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { plan } from "../src/plan";
import { selectHubs } from "../src/rules/hubs";
import { catalogWith, oneRoom, product } from "./fixtures";

const hubById = new Map(defaultCatalog.hubs.map((h) => [h.id, h]));

const zigbeeContact = product({ id: "zb-contact", deviceClass: "contact-sensor", protocols: ["zigbee"] });
const zigbeeMotion = product({ id: "zb-motion", deviceClass: "motion-sensor", protocols: ["zigbee"] });
const zigbeePlug = product({ id: "zb-plug", deviceClass: "smart-plug", protocols: ["zigbee"], power: "plug" });

describe("hub rule", () => {
  it("adds a Zigbee coordinator when Zigbee devices are planned in Home Assistant", () => {
    const r = plan(oneRoom([{ needId: "door-window-open", quantity: 2 }]), "home-assistant", catalogWith([zigbeeContact]));
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-ha-zbt1"]);
    expect(r.requiredHubs[0]!.kind).toBe("zigbee-coordinator");
    expect(r.offerings[0]!.via).toEqual({ kind: "hub", hubId: "hub-ha-zbt1" });
  });

  it("adds each hub once, however many devices use it", () => {
    const r = plan(
      oneRoom([{ needId: "door-window-open", quantity: 3 }, { needId: "motion-detection" }, { needId: "lamp-control" }]),
      "home-assistant",
      catalogWith([zigbeeContact, zigbeeMotion, zigbeePlug]),
    );
    expect(r.requiredHubs).toHaveLength(1);
    expect(r.requiredHubs[0]!.forSlotIds).toHaveLength(3);
    expect(r.totals.hubs).toBe(hubById.get("hub-ha-zbt1")!.price.amount);
  });

  it("adds the vendor bridge for a Hue bulb in Apple Home", () => {
    const hue = product({ id: "hue", deviceClass: "smart-bulb", protocols: ["zigbee"], bridges: ["hub-hue-bridge"], power: "mains" });
    const r = plan(oneRoom([{ needId: "dimmable-ceiling-light", quantity: 4 }]), "apple-home", catalogWith([hue]));
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-hue-bridge"]);
  });

  it("adds no hub when everything is native", () => {
    const wifi = product({ id: "w", deviceClass: "smart-plug", protocols: ["wifi"] });
    const r = plan(oneRoom([{ needId: "lamp-control" }]), "home-assistant", catalogWith([wifi]));
    expect(r.requiredHubs).toEqual([]);
    expect(r.offerings[0]!.via).toEqual({ kind: "native" });
  });

  it("prefers a native offering over one that needs a hub", () => {
    const native = product({ id: "native", deviceClass: "smart-plug", protocols: ["wifi"], price: { amount: 30, currency: "USD", isExample: true } });
    const cheapZigbee = { ...zigbeePlug, price: { amount: 5, currency: "USD" as const, isExample: true } };
    const r = plan(oneRoom([{ needId: "lamp-control" }]), "home-assistant", catalogWith([native, cheapZigbee]));
    expect(r.requiredHubs).toEqual([]);
    expect(r.offerings.find((o) => o.recommended)!.productId).toBe("native");
    expect(r.offerings.find((o) => o.productId === "zb-plug")!.needsExtraHub).toBe(true);
  });

  it("shares one hub across protocols when it provides both (HomePod: Matter + Thread)", () => {
    const thread = product({ id: "t", deviceClass: "contact-sensor", protocols: ["thread"] });
    const matter = product({ id: "m", deviceClass: "smart-plug", protocols: ["matter-wifi"] });
    const r = plan(oneRoom([{ needId: "door-window-open" }, { needId: "lamp-control" }]), "apple-home", catalogWith([thread, matter]));
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-homepod-mini"]);
  });

  describe("selectHubs", () => {
    it("picks the hub that covers the most slots", () => {
      const picked = selectHubs(
        [
          { slotId: "a", routes: [{ protocol: "zigbee", hubOptions: ["hub-hue-bridge"] }, { protocol: "thread", hubOptions: ["hub-ha-zbt1-thread"] }] },
          { slotId: "b", routes: [{ protocol: "thread", hubOptions: ["hub-ha-zbt1-thread"] }] },
        ],
        hubById,
      );
      expect(picked).toEqual(["hub-ha-zbt1-thread"]);
    });

    it("breaks ties by preference order, not just price", () => {
      const picked = selectHubs([{ slotId: "a", routes: [{ protocol: "zigbee", hubOptions: ["hub-ha-zbt1", "hub-sonoff-zbdongle-e"] }] }], hubById);
      expect(picked).toEqual(["hub-ha-zbt1"]);
    });

    it("returns nothing when no slot demands a hub", () => {
      expect(selectHubs([], hubById)).toEqual([]);
    });
  });
});

import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { Product } from "../src/schema";
import { runningFacts, summarizeRunning } from "../src/running";
import { product } from "./fixtures";

describe("runningFacts", () => {
  it("never claims a subscription, battery or firmware fact the catalog doesn't hold", () => {
    const f = runningFacts(product({ id: "a", deviceClass: "smart-bulb", power: "battery" }), "zigbee");
    expect(f.subscription).toMatchObject({ value: "unknown", basis: "unchecked" });
    expect(f.battery).toMatchObject({ type: null, basis: "unchecked" });
    expect(f.firmware).toBeNull();
    expect(f.source).toBeNull();
  });

  it("infers local control from a local wireless standard, and says it is inferred", () => {
    for (const p of ["zigbee", "zwave", "thread", "matter-wifi", "vendor-rf"] as const) {
      const f = runningFacts(product({ id: "a", deviceClass: "smart-bulb", protocols: [p] }), p);
      expect(f.cloud).toMatchObject({ value: "local", basis: "inferred" });
    }
  });

  it("does not guess for plain Wi-Fi", () => {
    const f = runningFacts(product({ id: "a", deviceClass: "smart-plug", protocols: ["wifi"] }), "wifi");
    expect(f.cloud).toMatchObject({ value: "unknown", basis: "unchecked" });
  });

  it("only mentions batteries for battery-powered products", () => {
    expect(runningFacts(product({ id: "a", deviceClass: "x", power: "mains" }), "zigbee").battery).toBeNull();
  });

  it("uses maker data when present, with its source and date", () => {
    const f = runningFacts(
      product({
        id: "a",
        deviceClass: "x",
        power: "battery",
        protocols: ["wifi"],
        running: {
          subscription: "optional",
          subscriptionNote: "Video history costs extra",
          battery: "CR2032",
          batteryNote: "Maker says about a year",
          cloud: "hybrid",
          firmware: "Updates through the app",
          source: "https://example.com/spec",
          checked: "2026-12-20",
        },
      }),
      "wifi",
    );
    expect(f.subscription).toMatchObject({ value: "optional", basis: "maker", note: "Video history costs extra" });
    expect(f.battery).toMatchObject({ type: "CR2032", basis: "maker", note: "Maker says about a year" });
    expect(f.cloud).toMatchObject({ value: "hybrid", basis: "maker" });
    expect(f.firmware).toBe("Updates through the app");
    expect(f.source).toBe("https://example.com/spec");
  });

  it("rejects maker data with no source or date", () => {
    const bad = { ...defaultCatalog.products[0]!, running: { subscription: "none", cloud: "local" } };
    expect(() => Product.parse(bad)).toThrow();
  });
});

describe("summarizeRunning", () => {
  it("counts devices by what is known, kept apart from any price", () => {
    const rows = [
      runningFacts(product({ id: "1", deviceClass: "x", power: "battery" }), "zigbee"),
      runningFacts(product({ id: "2", deviceClass: "x", protocols: ["wifi"], power: "mains" }), "wifi"),
    ];
    const s = summarizeRunning(rows.map((facts, i) => ({ quantity: i + 1, facts })));
    expect(s).toMatchObject({ devices: 3, local: 1, notLocal: 2, batteryDevices: 1, subscriptionsNamed: 0, subscriptionsUnchecked: 3 });
    expect(s).not.toHaveProperty("monthly");
  });
});

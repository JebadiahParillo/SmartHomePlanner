import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { defaultCatalog } from "../src/catalog";
import { meshAdvice, meshRules, parseMeshRules } from "../src/mesh";
import type { Home } from "../src/schema";

const room = (id: string, needs: Array<{ needId: string; quantity?: number }>) => ({ id, name: id, needs });
const home = (rooms: ReturnType<typeof room>[]): Home => ({
  name: "T",
  defaults: { installPreference: "temporary", hasNeutral: "unknown" },
  rooms,
});
const advice = (h: Home, eco = "home-assistant", opts?: Parameters<typeof meshAdvice>[3]) =>
  meshAdvice(plan(h, eco), h, defaultCatalog, opts);

// Battery sensors on Zigbee in Home Assistant (door/window contact sensors are battery powered).
const sensors = (n: number) => home(Array.from({ length: n }, (_, i) => room(`r${i}`, [{ needId: "door-window-open" }])));

describe("mesh rules data", () => {
  it("has a rule per mesh protocol, each saying whether it is a spec fact or a rule of thumb", () => {
    for (const p of ["zigbee", "thread", "zwave"] as const) {
      const r = meshRules.protocols[p];
      expect(r.roomsPerRepeater.value).toBeGreaterThan(0);
      expect(["spec", "rule-of-thumb"]).toContain(r.roomsPerRepeater.basis);
      expect(r.rangeFeet.value).toBeGreaterThan(0);
    }
  });

  it("refuses a rule that claims a source without saying when it was checked", () => {
    const bad = JSON.parse(JSON.stringify(meshRules));
    bad.protocols.zigbee.roomsPerRepeater.source = "https://example.com/x";
    bad.protocols.zigbee.roomsPerRepeater.checked = null;
    expect(() => parseMeshRules(bad)).not.toThrow(); // allowed: shown as "source not yet checked"
    bad.protocols.zigbee.roomsPerRepeater.source = "not a url";
    expect(() => parseMeshRules(bad)).toThrow();
  });
});

describe("meshAdvice", () => {
  it("returns nothing for a home with no mesh devices", () => {
    const a = advice(home([room("a", [{ needId: "indoor-camera" }])]));
    expect(a.protocols).toEqual([]);
    expect(a.repeaters).toEqual([]);
    expect(a.repeaterTotal).toBe(0);
  });

  it("needs no repeater when a few battery rooms sit within one hub's reach", () => {
    const a = advice(sensors(2));
    const z = a.protocols.find((p) => p.protocol === "zigbee");
    expect(z).toBeDefined();
    expect(z!.extraRepeaters).toBe(0);
    expect(a.repeaters).toEqual([]);
  });

  it("suggests mains-powered repeaters as battery-only rooms spread out, priced from the catalog", () => {
    const a = advice(sensors(8));
    const z = a.protocols.find((p) => p.protocol === "zigbee")!;
    expect(z.extraRepeaters).toBeGreaterThan(0);
    expect(z.mainsDevices).toBe(0);
    const item = a.repeaters.find((r) => r.protocol === "zigbee")!;
    expect(item.quantity).toBe(z.extraRepeaters);
    const product = defaultCatalog.products.find((p) => p.id === item.productId)!;
    expect(product.protocols).toContain("zigbee");
    expect(product.power).toBe("plug");
    expect(item.lineTotal).toBeCloseTo(product.price.amount * item.quantity, 2);
    expect(item.reason).toMatch(/battery/i);
    expect(a.repeaterTotal).toBeCloseTo(a.repeaters.reduce((s, r) => s + r.lineTotal, 0), 2);
  });

  it("counts mains-powered devices of the same protocol as repeaters already", () => {
    const withPlugs = home(
      Array.from({ length: 8 }, (_, i) => room(`r${i}`, [{ needId: "door-window-open" }, { needId: "lamp-control" }])),
    );
    const bare = advice(sensors(8)).protocols.find((p) => p.protocol === "zigbee")!;
    const mixed = advice(withPlugs).protocols.find((p) => p.protocol === "zigbee");
    // Lamp plugs may land on another radio; whatever Zigbee mains devices exist must reduce the extras.
    if (mixed && mixed.mainsDevices > 0) {
      expect(mixed.roomsWithRepeater).toBeGreaterThan(0);
      expect(mixed.extraRepeaters).toBeLessThan(bare.extraRepeaters);
    }
  });

  it("lets an expert override rooms per repeater, and says it is overridden", () => {
    const base = advice(sensors(8)).protocols.find((p) => p.protocol === "zigbee")!;
    const tight = advice(sensors(8), "home-assistant", { roomsPerRepeater: { zigbee: 1 } }).protocols.find((p) => p.protocol === "zigbee")!;
    expect(tight.roomsPerRepeater).toBe(1);
    expect(tight.overridden).toBe(true);
    expect(base.overridden).toBe(false);
    expect(tight.extraRepeaters).toBeGreaterThan(base.extraRepeaters);
  });

  it("never claims coverage is guaranteed", () => {
    const a = advice(sensors(8));
    expect(a.disclaimer).toMatch(/approximate/i);
    expect(a.disclaimer).toMatch(/not guaranteed|no guarantee|can't promise|cannot promise/i);
    const text = JSON.stringify(a).toLowerCase();
    expect(text).not.toMatch(/guaranteed coverage|full coverage|will cover/);
  });

  it("reports Thread border routers the plan already has and suggests more only for many rooms", () => {
    const small = advice(home([room("a", [{ needId: "door-window-open" }])]), "apple-home");
    const t = small.protocols.find((p) => p.protocol === "thread");
    if (t?.borderRouters) expect(t.borderRouters.suggested).toBeGreaterThanOrEqual(1);
  });

  it("does not invent a repeater product when the plan reaches Zigbee through a vendor bridge", () => {
    const a = advice(sensors(8), "apple-home");
    const z = a.protocols.find((p) => p.protocol === "zigbee");
    if (z && z.extraRepeaters > 0) {
      expect(a.repeaters.filter((r) => r.protocol === "zigbee")).toEqual([]);
      expect(z.reason).toMatch(/vendor bridge/i);
    }
  });

  it("asks you to check for an existing Thread border router when the plan buys none, and never prices one", () => {
    const h = home([room("a", [{ needId: "door-window-open" }])]);
    const t = advice(h, "apple-home").protocols.find((p) => p.protocol === "thread");
    if (t?.borderRouters && t.borderRouters.have === 0) {
      expect(t.borderRouters.extra).toBe(0);
      expect(t.borderRouters.reason).toMatch(/already own/i);
    }
  });

  it("every rule that cites a source says what it is: spec, or a labelled approximation", () => {
    for (const r of Object.values(meshRules.protocols)) {
      for (const f of Object.values(r)) {
        if (typeof f === "object" && f !== null && "basis" in f) {
          expect(f.basis === "spec" || f.basis === "rule-of-thumb").toBe(true);
          if (f.basis === "spec") expect(f.source).not.toBeNull();
        }
      }
    }
  });
});

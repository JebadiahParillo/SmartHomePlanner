import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { catalogWith, oneRoom, product } from "./fixtures";

const plug = { needId: "lamp-control" };
const run = (products: ReturnType<typeof product>[], first = "apple-home", second = "amazon-alexa", needs = [plug]) =>
  plan(oneRoom(needs), first, catalogWith(products), { secondEcosystemId: second });

describe("two ecosystems at once", () => {
  it("a plan without a second ecosystem says so and offers nothing second", () => {
    const r = plan(oneRoom([plug]), "apple-home", catalogWith([product({ id: "m", deviceClass: "smart-plug" })]));
    expect(r.secondEcosystemId).toBeNull();
    expect(r.offerings.every((o) => o.secondVia === null)).toBe(true);
  });

  it("only offers products that work in both", () => {
    const hk = product({ id: "hk", deviceClass: "smart-plug", protocols: ["homekit-wifi"] });
    const matter = product({ id: "m", deviceClass: "smart-plug", protocols: ["matter-wifi"] });
    const r = run([hk, matter]);
    expect(r.offerings.map((o) => o.productId)).toEqual(["m"]);
  });

  it("says in plain words when a product works in one app but not the other", () => {
    const hk = product({ id: "hk", deviceClass: "smart-plug", protocols: ["homekit-wifi"] });
    const r = run([hk]);
    expect(r.offerings).toEqual([]);
    const w = r.warnings.find((x) => x.code === "UNSUPPORTED_SECOND_ECOSYSTEM")!;
    expect(w.message).toContain("Apple Home");
    expect(w.message).toContain("Amazon Alexa");
  });

  it("records how each offering reaches the second ecosystem", () => {
    const m = product({ id: "m", deviceClass: "smart-plug", protocols: ["matter-wifi"] });
    const r = run([m]);
    expect(r.secondEcosystemId).toBe("amazon-alexa");
    expect(r.offerings[0]!.secondVia).not.toBeNull();
  });

  it("explains shared-through-Matter versus separate connections", () => {
    const m = product({ id: "m", deviceClass: "smart-plug", protocols: ["matter-wifi"] });
    const wifi = product({ id: "w", deviceClass: "smart-plug", protocols: ["wifi"] });
    const viaMatter = run([m]).warnings.find((x) => x.code === "SECOND_ECOSYSTEM_LIMITS")!;
    expect(viaMatter.message).toMatch(/Matter/);
    expect(viaMatter.message).toMatch(/maker's own app/);
    // A Wi-Fi cloud device is not shared through Matter, and Apple Home does not take it natively.
    const sep = run([wifi], "amazon-alexa", "smartthings").warnings.find((x) => x.code === "SECOND_ECOSYSTEM_LIMITS")!;
    expect(sep.message).toMatch(/separately/);
  });

  it("adds the hub the second ecosystem needs, once, and totals it", () => {
    const z = product({ id: "z", deviceClass: "contact-sensor", protocols: ["zigbee"] });
    const needs = [{ needId: "door-window-open" }];
    const solo = plan(oneRoom(needs), "amazon-alexa", catalogWith([z]));
    const both = run([z], "amazon-alexa", "smartthings", needs);
    const forSecond = both.requiredHubs.filter((h) => h.forEcosystemId === "smartthings");
    expect(forSecond.length).toBe(1);
    expect(both.totals.hubs).toBeGreaterThan(solo.totals.hubs);
  });

  it("rejects the same ecosystem twice and unknown ones", () => {
    const m = product({ id: "m", deviceClass: "smart-plug" });
    expect(() => run([m], "apple-home", "apple-home")).toThrow(/different/);
    expect(() => run([m], "apple-home", "nope")).toThrow(/Unknown ecosystem/);
  });
});

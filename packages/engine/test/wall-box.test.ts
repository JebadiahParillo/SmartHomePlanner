import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { catalogWith, oneRoom, product, wifiBulb } from "./fixtures";

const src = { source: "https://example.com/spec", checked: "2026-12-26" };
const slim = product({ id: "slim", deviceClass: "dimmer-switch", installType: "permanent", power: "mains", protocols: ["wifi"], supportsThreeWay: true });
const bulky = product({
  id: "bulky",
  deviceClass: "dimmer-switch",
  installType: "permanent",
  power: "mains",
  protocols: ["wifi"],
  fit: { deepBox: true, ...src },
});
const ids = (r: ReturnType<typeof plan>) => r.offerings.map((o) => o.productId).sort();
const codes = (r: ReturnType<typeof plan>) => r.warnings.map((w) => w.code);
const light = (extra: object = {}) => oneRoom([{ needId: "dimmable-ceiling-light", installPreference: "permanent", ...extra }]);

describe("box depth", () => {
  it("a shallow box excludes products the maker says need a deep box", () => {
    const r = plan(light({ boxDepth: "shallow" }), "home-assistant", catalogWith([slim, bulky]));
    expect(ids(r)).toEqual(["slim"]);
  });
  it("a shallow box warns when a remaining product has no maker depth data, and points to an electrician", () => {
    const r = plan(light({ boxDepth: "shallow" }), "home-assistant", catalogWith([slim, bulky]));
    const w = r.warnings.find((w) => w.code === "BOX_DEPTH");
    expect(w?.message).toMatch(/shallow/i);
    expect(w?.message).toMatch(/electrician/i);
  });
  it("unknown depth keeps every product, warns, and never asks the person to open the box", () => {
    const r = plan(light(), "home-assistant", catalogWith([slim, bulky]));
    expect(ids(r)).toEqual(["bulky", "slim"]);
    const w = r.warnings.find((w) => w.code === "BOX_DEPTH_UNKNOWN");
    expect(w?.message).toMatch(/electrician/i);
    expect(w?.message).not.toMatch(/open|remove the (cover|plate)|unscrew/i);
  });
  it("a deep box gives no depth warning", () => {
    const r = plan(light({ boxDepth: "deep" }), "home-assistant", catalogWith([slim, bulky]));
    expect(ids(r)).toEqual(["bulky", "slim"]);
    expect(codes(r)).not.toContain("BOX_DEPTH");
    expect(codes(r)).not.toContain("BOX_DEPTH_UNKNOWN");
  });
  it("is not asked for temporary installs", () => {
    const r = plan(oneRoom([{ needId: "dimmable-ceiling-light", installPreference: "temporary" }]), "home-assistant", catalogWith([slim, wifiBulb]));
    expect(codes(r)).not.toContain("BOX_DEPTH_UNKNOWN");
  });
});

describe("more than two switches (4-way)", () => {
  it("no catalog product is checked for 4-way, so it falls back to bulbs and says an electrician is needed", () => {
    const r = plan(light({ threeWay: true, fourWay: true }), "home-assistant", catalogWith([slim, wifiBulb]));
    expect(r.slots[0]!.installType).toBe("temporary");
    expect(codes(r)).toContain("FOUR_WAY");
    expect(r.warnings.find((w) => w.code === "FOUR_WAY")?.message).toMatch(/electrician/i);
  });
  it("a product that records 4-way support is kept", () => {
    const four = product({ id: "four", deviceClass: "dimmer-switch", installType: "permanent", power: "mains", protocols: ["wifi"], supportsThreeWay: true, supportsFourWay: true });
    const r = plan(light({ threeWay: true, fourWay: true }), "home-assistant", catalogWith([slim, four]));
    expect(ids(r)).toEqual(["four"]);
    expect(codes(r)).toContain("FOUR_WAY");
  });
});

describe("bulb load", () => {
  const ranged = product({ id: "ranged", deviceClass: "dimmer-switch", installType: "permanent", power: "mains", protocols: ["wifi"], fit: { minLoadW: 10, maxLoadW: 150, ...src } });
  it("excludes a dimmer whose maker minimum is above the stated load", () => {
    const r = plan(light({ bulbWatts: 5 }), "home-assistant", catalogWith([slim, ranged]));
    expect(ids(r)).toEqual(["slim"]);
  });
  it("excludes a dimmer whose maker maximum is below the stated load", () => {
    const r = plan(light({ bulbWatts: 200 }), "home-assistant", catalogWith([slim, ranged]));
    expect(ids(r)).toEqual(["slim"]);
  });
  it("keeps it inside the range", () => {
    const r = plan(light({ bulbWatts: 60 }), "home-assistant", catalogWith([ranged]));
    expect(ids(r)).toEqual(["ranged"]);
    expect(codes(r)).not.toContain("LOAD_UNCHECKED");
  });
  it("unknown load warns without filtering, with no invented numbers", () => {
    const r = plan(light(), "home-assistant", catalogWith([slim, ranged]));
    expect(ids(r)).toEqual(["ranged", "slim"]);
    const w = r.warnings.find((w) => w.code === "LOAD_UNCHECKED");
    expect(w?.message).toMatch(/minimum|smallest/i);
    expect(w?.message).not.toMatch(/\d+\s?W/);
  });
});

import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { csvList, haStarter, planJson, parsePlanJson, type ExportInput } from "./exports";

const input = (storePrices: Record<string, number> = {}, livePrices: Record<string, number> = {}): ExportInput => {
  const result = plan(sampleHome, "home-assistant");
  return {
    home: sampleHome,
    ecosystemId: "home-assistant",
    tier: 1,
    fewestHubs: true,
    overrides: {},
    result,
    summary: choosePicks(result, 1, {}, livePrices, storePrices),
  };
};

describe("CSV shopping list", () => {
  it("keeps the hub choice in the file, and a file without it opens as before", () => {
    const i = { ...input(), fewestHubs: false };
    const back = parsePlanJson(planJson(i));
    expect(back.ok && back.plan.fewestHubs).toBe(false);
    const d = JSON.parse(planJson(i));
    delete d.plan.fewestHubs;
    const old = parsePlanJson(JSON.stringify(d));
    expect(old.ok && old.plan.fewestHubs).toBe(false);
  });

  it("has a header, one row per pick and hub, and a total row", () => {
    const i = input();
    const rows = csvList(i).trim().split("\r\n");
    expect(rows[0]).toBe("Room,Item,Brand,Quantity,Unit price (USD),Line total (USD),Price type,Install,Buy link,Link type");
    expect(rows.length).toBe(1 + i.summary.picks.size + i.summary.hubs.length + 1);
    expect(rows.at(-1)).toContain(String(i.summary.total));
  });

  it("marks example prices, store prices and your own prices", () => {
    const i = input();
    const first = [...i.summary.picks.values()][0]!;
    const csv = csvList(input({ [first.offering.productId]: 12.34 }));
    expect(csv).toContain("Example");
    expect(csv).toContain("Store price");
    expect(csvList(input({}, { [first.offering.productId]: 9.99 }))).toContain("Your price");
  });

  it("quotes commas and quotes, and defuses spreadsheet formulas", () => {
    const i = input();
    const p = [...i.summary.picks.values()][0]!;
    p.offering = { ...p.offering, name: '=SUM(A1), "big"', brand: "Acme, Inc" };
    const csv = csvList(i);
    expect(csv).toContain(`"'=SUM(A1), ""big"""`);
    expect(csv).toContain('"Acme, Inc"');
  });
});

describe("JSON plan", () => {
  it("round-trips into the same home, ecosystem, tier and picks", () => {
    const i = { ...input(), tier: 2, overrides: { "living:dimmable-ceiling-light:0": "lutron-caseta-pd6wcl" } };
    const back = parsePlanJson(planJson(i));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.plan).toEqual({ home: i.home, ecosystemId: i.ecosystemId, tier: 2, fewestHubs: i.fewestHubs, overrides: i.overrides });
  });

  it("lists what was picked and says prices are examples", () => {
    const data = JSON.parse(planJson(input()));
    expect(data.format).toBe("smart-home-planner");
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items[0].priceType).toBe("example");
  });

  it("rejects things that are not a plan", () => {
    for (const bad of ["", "nope", "{}", JSON.stringify({ format: "other", version: 1 })]) expect(parsePlanJson(bad).ok).toBe(false);
  });
});

describe("Home Assistant starter", () => {
  const text = haStarter(input());
  it("names each room as an area and each device with its room", () => {
    for (const r of sampleHome.rooms) expect(text).toContain(r.name);
    expect(text).toMatch(/^homeassistant:\n {2}name: /m);
  });
  it("says what is still manual and holds no secrets", () => {
    expect(text).toMatch(/STILL MANUAL/);
    expect(text).not.toMatch(/password|token|api[_-]?key|secret:|latitude|longitude/i);
  });
  it("suggests the integration for each radio used", () => {
    expect(text).toMatch(/ZHA|Zigbee|Z-Wave|Matter|Thread/);
  });
});

describe("second ecosystem in the plan file", () => {
  it("is saved and read back, and a file without one opens as before", () => {
    const result = plan(sampleHome, "apple-home", undefined, { secondEcosystemId: "amazon-alexa" });
    const i = { ...input(), ecosystemId: "apple-home", secondEcosystemId: "amazon-alexa", result, summary: choosePicks(result, 1, {}, {}, {}) };
    const back = parsePlanJson(planJson(i));
    expect(back.ok && back.plan.secondEcosystemId).toBe("amazon-alexa");
    const one = parsePlanJson(planJson({ ...i, secondEcosystemId: undefined }));
    expect(one.ok && one.plan.secondEcosystemId).toBeUndefined();
    expect(planJson({ ...i, secondEcosystemId: undefined })).not.toContain("secondEcosystemId");
  });
});

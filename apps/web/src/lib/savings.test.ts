import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { eligiblePrograms, finderUrl, isZip, netOfRebates, PROGRAMS, ZIP_NOTE } from "./savings";
import { PRIVACY_PAGE } from "./privacy";

const build = (eco = "apple-home") => {
  const result = plan(sampleHome, eco);
  return { result, summary: choosePicks(result, 1, {}, {}) };
};

describe("incentive data", () => {
  it("every program has a link, a claim and a checked date or null", () => {
    expect(PROGRAMS.length).toBeGreaterThan(0);
    for (const p of PROGRAMS) {
      expect(p.url).toMatch(/^https:\/\//);
      expect(p.claim.length).toBeGreaterThan(0);
      expect(p.checked === null || /^\d{4}-\d{2}-\d{2}$/.test(p.checked)).toBe(true);
    }
  });
});

describe("isZip / finderUrl", () => {
  it("accepts only 5-digit ZIPs", () => {
    expect(isZip("94105")).toBe(true);
    expect(isZip("9410")).toBe(false);
    expect(isZip("94105-1234")).toBe(false);
    expect(isZip("abcde")).toBe(false);
  });
  it("never puts a ZIP in a link unless the program is known to take one", () => {
    const p = { ...PROGRAMS[0]!, zipParam: null };
    expect(finderUrl(p, "94105")).toBe(p.url);
    expect(finderUrl({ ...p, zipParam: "zip" }, "94105")).toBe(`${p.url}?zip=94105`);
    expect(finderUrl({ ...p, zipParam: "zip" }, "nope")).toBe(p.url);
  });
});

describe("eligiblePrograms", () => {
  it("lists a program only with the picked items it could cover", () => {
    const { result, summary } = build();
    const rows = eligiblePrograms(result, summary);
    for (const r of rows) {
      expect(r.slotIds.length).toBeGreaterThan(0);
      for (const id of r.slotIds) {
        const slot = result.slots.find((s) => s.id === id)!;
        expect(r.program.classes).toContain(slot.deviceClass);
        expect(summary.picks.has(id)).toBe(true);
      }
    }
  });
  it("is empty when nothing in the plan matches", () => {
    const { result, summary } = build();
    expect(eligiblePrograms({ ...result, slots: [] }, summary)).toEqual([]);
  });
});

describe("netOfRebates", () => {
  it("is null when the user entered nothing: the app works with no rebate at all", () => {
    const { result, summary } = build();
    expect(netOfRebates(result, summary, {})).toBeNull();
  });
  it("subtracts only what was typed in, per device, and never below zero", () => {
    const { result, summary } = build();
    const rows = eligiblePrograms(result, summary);
    expect(rows.length).toBeGreaterThan(0);
    const row = rows[0]!;
    const devices = row.slotIds.reduce((n, id) => n + result.slots.find((s) => s.id === id)!.quantity, 0);
    const n = netOfRebates(result, summary, { [row.program.id]: { perDevice: 10, on: "2026-12-26" } })!;
    expect(n.rebates).toBe(10 * devices);
    expect(n.net).toBe(Math.max(0, Math.round((summary.total - n.rebates) * 100) / 100));
    const huge = netOfRebates(result, summary, { [row.program.id]: { perDevice: 1e9, on: "2026-12-26" } })!;
    expect(huge.net).toBeGreaterThanOrEqual(0);
    expect(huge.rebates).toBeLessThanOrEqual(summary.total);
  });
  it("ignores entries for programs that do not cover anything picked, and bad amounts", () => {
    const { result, summary } = build();
    expect(netOfRebates(result, summary, { nope: { perDevice: 50, on: "2026-12-26" } })).toBeNull();
    const row = eligiblePrograms(result, summary)[0]!;
    expect(netOfRebates(result, summary, { [row.program.id]: { perDevice: -5, on: "2026-12-26" } })).toBeNull();
    expect(netOfRebates(result, summary, { [row.program.id]: { perDevice: NaN, on: "2026-12-26" } })).toBeNull();
  });
});

describe("ENERGY STAR link", () => {
  it("builds the checked ZIP link and covers thermostats", () => {
    const p = PROGRAMS.find((x) => x.id === "energystar-rebate-finder")!;
    expect(finderUrl(p, "94105")).toBe("https://www.energystar.gov/rebate-finder?zip_code_filter=94105");
    expect(p.classes).toContain("thermostat");
    expect(p.checked).toBe("2026-12-26");
  });
});

describe("ZIP privacy wording", () => {
  it("says plainly that opening the ENERGY STAR link sends it the ZIP", () => {
    expect(ZIP_NOTE).toMatch(/energy star/i);
    expect(ZIP_NOTE).toMatch(/receives|gets|sees/i);
    expect(ZIP_NOTE).toMatch(/link/i);
  });
  it("the privacy page makes the same point", () => {
    const text = JSON.stringify(PRIVACY_PAGE);
    expect(text).toMatch(/ZIP/);
    expect(text).toMatch(/ENERGY STAR/);
  });
});

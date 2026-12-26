import { describe, expect, it } from "vitest";
import { meshAdvice, plan, sampleHomes } from "@shp/engine";
import { meshLines, sourceLabel } from "./meshText";

const spread = sampleHomes.find((s) => s.id === "security-first")!;
const advice = meshAdvice(plan(spread.home, "home-assistant"), spread.home);

describe("meshText", () => {
  it("labels a rule's source honestly", () => {
    expect(sourceLabel({ value: 3, basis: "rule-of-thumb", source: null, checked: null })).toBe("Rule of thumb, no source");
    expect(sourceLabel({ value: 3, basis: "spec", source: "https://example.com", checked: null })).toMatch(/not yet checked/i);
    expect(sourceLabel({ value: 3, basis: "spec", source: "https://example.com", checked: "2026-12-26" })).toMatch(/2026-12-26/);
  });

  it("writes copy-and-print lines with the disclaimer and example-price note", () => {
    const lines = meshLines(advice);
    const text = lines.join("\n");
    expect(text).toMatch(/approximate/i);
    expect(text).toMatch(/not guaranteed/i);
    expect(text).toMatch(/example price/i);
    expect(text).toContain(advice.repeaters[0]!.name);
  });

  it("writes nothing when the plan has no mesh devices", () => {
    expect(meshLines({ protocols: [], repeaters: [], repeaterTotal: 0, disclaimer: "x" })).toEqual([]);
  });
});

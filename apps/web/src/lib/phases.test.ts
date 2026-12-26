import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { budgetAdvice, phaseOf, phaseTotals, setPhase } from "./phases";

const result = plan(sampleHome, "home-assistant");
const summary = choosePicks(result, 1, {}, {});
const slotIds = result.slots.filter((s) => summary.picks.has(s.id)).map((s) => s.id);
const cents = (n: number) => Math.round(n * 100);

describe("phaseTotals", () => {
  it("puts everything in Start now when nothing is marked", () => {
    const t = phaseTotals(result, summary, {});
    expect(t.later).toBe(0);
    expect(t.now).toBeCloseTo(summary.total, 2);
  });

  it("adds up to the full total however items are split, and counts hubs in Start now", () => {
    const phases = setPhase({}, slotIds.slice(0, 3), "later");
    const t = phaseTotals(result, summary, phases);
    expect(cents(t.now + t.later)).toBe(cents(summary.total));
    expect(t.later).toBeCloseTo(slotIds.slice(0, 3).reduce((s, id) => s + summary.picks.get(id)!.lineTotal, 0), 2);
    expect(t.hubs).toBe(summary.hubsTotal);
    // Even with everything marked Later, hubs are bought first.
    const all = phaseTotals(result, summary, setPhase({}, slotIds, "later"));
    expect(all.now).toBeCloseTo(summary.hubsTotal, 2);
  });
});

describe("setPhase", () => {
  it("stores only Later, so Start now is the default", () => {
    const later = setPhase({}, ["a", "b"], "later");
    expect(phaseOf(later, "a")).toBe("later");
    expect(phaseOf(later, "zzz")).toBe("now");
    expect(setPhase(later, ["a"], "now")).toEqual({ b: "later" });
  });
});

describe("budgetAdvice", () => {
  const now = phaseTotals(result, summary, {}).now;

  it("says nothing without a budget", () => {
    expect(budgetAdvice(result, summary, {}, null, {})).toBeNull();
  });

  it("reports room left and suggests nothing when under budget", () => {
    const a = budgetAdvice(result, summary, {}, now + 50, {})!;
    expect(a.over).toBe(false);
    expect(a.difference).toBeCloseTo(50, 2);
    expect(a.suggestions).toEqual([]);
  });

  it("suggests changes that bring Start now under a budget, without changing any pick", () => {
    const budget = now - 40;
    const a = budgetAdvice(result, summary, {}, budget, {})!;
    expect(a.over).toBe(true);
    expect(a.difference).toBeCloseTo(-40, 2);
    expect(a.suggestions.length).toBeGreaterThan(0);
    expect(a.covered).toBe(true);
    expect(a.suggestions.reduce((s, x) => s + x.saves, 0)).toBeGreaterThanOrEqual(40);
    for (const x of a.suggestions) expect(x.saves).toBeGreaterThan(0);
    // Picks are untouched: advice is read-only.
    expect(choosePicks(result, 1, {}, {}).total).toBe(summary.total);
  });

  it("only suggests items that are in Start now, and falls back to deferring", () => {
    const phases = setPhase({}, slotIds.slice(0, 2), "later");
    const t = phaseTotals(result, summary, phases);
    const a = budgetAdvice(result, summary, phases, t.hubs + 1, {})!;
    expect(a.suggestions.every((x) => !slotIds.slice(0, 2).includes(x.slotId))).toBe(true);
    expect(a.suggestions.some((x) => x.kind === "defer")).toBe(true);
  });

  it("reports when hubs alone are over budget", () => {
    const a = budgetAdvice(result, summary, {}, 1, {})!;
    expect(a.covered).toBe(false);
  });
});

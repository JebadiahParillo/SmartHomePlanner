import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { guideFor, guideLines, toolsAndSupplies, toolsLines } from "./guideText";

describe("guideText", () => {
  const result = plan(sampleHome, "home-assistant");
  const summary = choosePicks(result, 1, {}, {});
  const guide = guideFor(result, summary);

  it("guides the devices the user actually picked", () => {
    for (const [slotId, pick] of summary.picks) {
      expect(guide.devices.find((d) => d.slotId === slotId)!.productId).toBe(pick.offering.productId);
    }
  });

  it("prints hub steps, then each room's steps, and keeps the electrician flag", () => {
    const text = guideLines(guide).join("\n");
    expect(text).toMatch(/How to connect everything/);
    expect(text).toContain("Living room");
    expect(text).toMatch(/licensed electrician/);
    expect(text.indexOf("Hubs")).toBeLessThan(text.indexOf("Living room"));
  });

  it("prints tools and supplies as a checklist with optional items marked and the breaker note", () => {
    const text = toolsLines(toolsAndSupplies(result)).join("\n");
    expect(text).toMatch(/^Tools and supplies/);
    expect(text).toContain("[ ] Non-contact voltage tester - for");
    expect(text).toMatch(/\(optional\)/);
    expect(text).toMatch(/breaker/);
    expect(text).toMatch(/licensed electrician/);
  });

  it("prints nothing when no tools are needed", () => {
    expect(toolsLines({ items: [], safetyNote: null })).toEqual([]);
  });
});

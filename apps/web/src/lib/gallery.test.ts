import { describe, expect, it } from "vitest";
import { sampleHomes } from "@shp/engine";
import { galleryCards, samplePlanData } from "./gallery";

describe("gallery (#54)", () => {
  it("has a card per sample with rooms, devices and an example total", () => {
    const cards = galleryCards();
    expect(cards.map((c) => c.id)).toEqual(sampleHomes.map((s) => s.id));
    for (const c of cards) {
      expect(c.rooms).toBeGreaterThan(0);
      expect(c.devices).toBeGreaterThan(0);
      expect(c.total).toBeGreaterThan(0);
      expect(c.ecosystemName.length).toBeGreaterThan(0);
    }
  });

  it("opens a sample as a new plan on the plan step with its own ecosystem", () => {
    const s = sampleHomes[2]!;
    const d = samplePlanData(s);
    expect(d.home).toBe(s.home);
    expect(d.ecosystemId).toBe(s.ecosystemId);
    expect(d.step).toBe("plan");
    expect(d.progress).toEqual({});
  });
});

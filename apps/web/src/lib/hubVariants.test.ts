import { describe, expect, it } from "vitest";
import { defaultCatalog, sampleHome } from "@shp/engine";
import { hubVariants } from "./hubVariants";

describe("hubVariants", () => {
  for (const eco of defaultCatalog.ecosystems) {
    it(`${eco.name}: the hub-light variant never uses more hubs than the cheapest`, () => {
      const v = hubVariants(sampleHome, eco.id, 1);
      expect(v.hubLight.hubs).toBeLessThanOrEqual(v.cheapest.hubs);
    });
  }

  it("labels the cheaper variant, and says so when hub-light is also cheapest", () => {
    for (const eco of defaultCatalog.ecosystems) {
      const v = hubVariants(sampleHome, eco.id, 1);
      expect(v.cheapestLabel === "Cheapest" ? v.cheapest.total < v.hubLight.total : v.cheapest.total >= v.hubLight.total).toBe(true);
      expect(v.explanation.length).toBeGreaterThan(10);
    }
  });

  it("counts hubs from what is actually bought, each once", () => {
    const v = hubVariants(sampleHome, "home-assistant", 1);
    expect(v.hubLight.hubNames.length).toBe(new Set(v.hubLight.hubNames).size);
    expect(v.hubLight.hubs).toBe(v.hubLight.hubNames.length);
  });
});

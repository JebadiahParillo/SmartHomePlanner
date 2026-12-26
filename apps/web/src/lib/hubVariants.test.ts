import { describe, expect, it } from "vitest";
import { defaultCatalog, sampleHome } from "@shp/engine";
import { hubVariants, picksFor } from "./hubVariants";

describe("hubVariants", () => {
  for (const eco of defaultCatalog.ecosystems) {
    it(`${eco.name}: the hub-light variant never uses more hubs than the cheapest`, () => {
      const v = hubVariants(sampleHome, eco.id, 1, {}, {});
      expect(v.hubLight.hubs).toBeLessThanOrEqual(v.cheapest.hubs);
    });
  }

  it("labels the cheaper variant, and says so when hub-light is also cheapest", () => {
    for (const eco of defaultCatalog.ecosystems) {
      const v = hubVariants(sampleHome, eco.id, 1, {}, {});
      expect(v.cheapestLabel === "Cheapest" ? v.cheapest.total < v.hubLight.total : v.cheapest.total >= v.hubLight.total).toBe(true);
      expect(v.explanation.length).toBeGreaterThan(10);
    }
  });

  it("counts hubs from what is actually bought, each once", () => {
    const v = hubVariants(sampleHome, "home-assistant", 1, {}, {});
    expect(v.hubLight.hubNames.length).toBe(new Set(v.hubLight.hubNames).size);
    expect(v.hubLight.hubs).toBe(v.hubLight.hubNames.length);
  });
});

describe("the Cheapest card matches the plan you get", () => {
  it("shows exactly the total of the picks for each choice", () => {
    for (const eco of defaultCatalog.ecosystems) {
      const v = hubVariants(sampleHome, eco.id, 1, {}, {});
      expect(v.hubLight.total).toBe(picksFor(sampleHome, eco.id, true, 1, {}, {}, {}).total);
      expect(v.cheapest.total).toBe(picksFor(sampleHome, eco.id, false, 1, {}, {}, {}).total);
      expect(v.cheapest.hubs).toBe(picksFor(sampleHome, eco.id, false, 1, {}, {}, {}).hubs.length);
    }
  });

  it("uses the prices you typed or the store's, like the plan does", () => {
    const live = { [defaultCatalog.products[0]!.id]: 1 };
    const v = hubVariants(sampleHome, "home-assistant", 1, live, {});
    expect(v.hubLight.total).toBe(picksFor(sampleHome, "home-assistant", true, 1, {}, live, {}).total);
  });

  it("only calls the other choice Cheapest when it really costs less", () => {
    for (const eco of defaultCatalog.ecosystems) {
      const v = hubVariants(sampleHome, eco.id, 1, {}, {});
      expect(v.cheapestLabel === "Cheapest").toBe(v.cheapest.total < v.hubLight.total);
    }
  });
});

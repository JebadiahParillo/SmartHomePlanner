import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { plan } from "../src/plan";
import { sampleHome } from "../src/sample-home";
import { selectHubs } from "../src/rules/hubs";

const hubById = new Map(defaultCatalog.hubs.map((h) => [h.id, h]));
const ids = defaultCatalog.hubs.map((h) => h.id);

describe("fewest hubs", () => {
  it("finds a smaller set than greedy when greedy is fooled", () => {
    const [x, a, b] = ids;
    // x covers 1-4, a covers 1,2,5, b covers 3,4,6. Greedy takes x then needs a and b (3 hubs); 2 is enough.
    const d = (slotId: string, hubs: string[]) => ({ slotId, routes: [{ protocol: "zigbee" as const, hubOptions: hubs }] });
    const demands = [d("1", [x!, a!]), d("2", [x!, a!]), d("3", [x!, b!]), d("4", [x!, b!]), d("5", [a!]), d("6", [b!])];
    expect(selectHubs(demands, hubById)).toHaveLength(3);
    expect(selectHubs(demands, hubById, { fewest: true }).sort()).toEqual([a, b].sort());
  });

  it("never needs more hubs than the default plan, for every ecosystem", () => {
    for (const eco of defaultCatalog.ecosystems) {
      const base = plan(sampleHome, eco.id);
      const light = plan(sampleHome, eco.id, defaultCatalog, { fewestHubs: true });
      expect(light.requiredHubs.length, eco.id).toBeLessThanOrEqual(base.requiredHubs.length);
    }
  });

  it("every recommended offering still works in the hub-light plan", () => {
    for (const eco of defaultCatalog.ecosystems) {
      const light = plan(sampleHome, eco.id, defaultCatalog, { fewestHubs: true });
      const hubIds = new Set(light.requiredHubs.map((h) => h.hubId));
      for (const o of light.offerings.filter((o) => o.recommended)) {
        if (o.via.kind === "hub") expect(hubIds.has(o.via.hubId), `${eco.id} ${o.productId}`).toBe(true);
      }
    }
  });
});

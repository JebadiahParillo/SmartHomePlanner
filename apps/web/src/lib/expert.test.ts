import { describe, expect, it } from "vitest";
import { defaultCatalog, plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { applyBans, expertRows, meshNotes, pinProduct, protocolCounts, toggleBan, type Bans } from "./expert";

const result = plan(sampleHome, "home-assistant");
const summary = choosePicks(result, 0, {}, {});
const rows = expertRows(result, summary);
const none: Bans = { products: [], brands: [] };

describe("expertRows", () => {
  it("has one row per slot that has a pick, with data taken from the catalog", () => {
    expect(rows).toHaveLength(summary.picks.size);
    const r = rows[0]!;
    const product = defaultCatalog.products.find((p) => p.id === r.productId)!;
    expect(r.brand).toBe(product.brand);
    expect(r.matter).toBe(product.protocols.includes("matter-wifi"));
  });

  it("says 'Not recorded' for local control unless the catalog or the protocol says so", () => {
    for (const r of rows) {
      const product = defaultCatalog.products.find((p) => p.id === r.productId)!;
      if (["zigbee", "zwave", "thread"].includes(r.protocol)) expect(r.localControl).toBe("Local by design");
      else if (!product.running?.cloud) expect(r.localControl).toBe("Not recorded");
    }
  });
});

describe("protocolCounts", () => {
  it("adds up to the number of devices", () => {
    const total = protocolCounts(rows).reduce((n, c) => n + c.devices, 0);
    expect(total).toBe(rows.reduce((n, r) => n + r.quantity, 0));
  });
});

describe("meshNotes", () => {
  it("counts mains-powered devices per mesh protocol, from the catalog's power field", () => {
    const fake = [
      { protocol: "zigbee", power: "mains", quantity: 2 },
      { protocol: "zigbee", power: "battery", quantity: 3 },
      { protocol: "wifi", power: "mains", quantity: 4 },
    ].map((r) => ({ ...rows[0]!, ...r }));
    const notes = meshNotes(fake as typeof rows);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/Zigbee/);
    expect(notes[0]).toMatch(/2 mains-powered/);
    expect(notes[0]).toMatch(/3 battery/);
  });
});

describe("bans and pins", () => {
  it("toggles a ban on and off", () => {
    const on = toggleBan(none, "brands", "Lutron");
    expect(on.brands).toEqual(["Lutron"]);
    expect(toggleBan(on, "brands", "Lutron")).toEqual(none);
  });

  it("removes banned products and brands from the catalog the planner sees", () => {
    const cat = applyBans(defaultCatalog, { products: ["tapo-s505"], brands: ["Lutron"] });
    expect(cat.products.some((p) => p.id === "tapo-s505")).toBe(false);
    expect(cat.products.some((p) => p.brand === "Lutron")).toBe(false);
    expect(cat.products.length).toBeLessThan(defaultCatalog.products.length);
    expect(applyBans(defaultCatalog, none)).toBe(defaultCatalog);
  });

  it("keeps a banned brand out of the plan", () => {
    const r = plan(sampleHome, "home-assistant", applyBans(defaultCatalog, { products: [], brands: ["Lutron"] }));
    expect(r.offerings.some((o) => o.brand === "Lutron")).toBe(false);
  });

  it("pins a product in every slot that offers it", () => {
    const productId = result.offerings.find((o) => !o.recommended)!.productId;
    const pins = pinProduct(result, productId);
    expect(Object.keys(pins).length).toBeGreaterThan(0);
    for (const [slotId, id] of Object.entries(pins)) {
      expect(id).toBe(productId);
      expect(result.offerings.some((o) => o.slotId === slotId && o.productId === productId)).toBe(true);
    }
  });
});

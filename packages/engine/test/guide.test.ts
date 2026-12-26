import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { sampleHome } from "../src/sample-home";
import { buildGuide } from "../src/guide";
import { ELECTRICIAN_MESSAGE } from "../src/types";

describe.each(["home-assistant", "apple-home", "google-home", "amazon-alexa", "smartthings"])("connection guide in %s", (eco) => {
  const r = plan(sampleHome, eco);
  const g = buildGuide(r);

  it("has connection steps for every recommended device", () => {
    const recommended = r.offerings.filter((o) => o.recommended);
    expect(recommended.length).toBeGreaterThan(0);
    for (const o of recommended) {
      const d = g.devices.find((x) => x.slotId === o.slotId);
      expect(d, o.slotId).toBeDefined();
      expect(d!.steps.length, o.slotId).toBeGreaterThanOrEqual(2);
    }
  });

  it("tells hub-routed devices to set up that hub first", () => {
    for (const o of r.offerings.filter((o) => o.recommended && o.via.kind === "hub")) {
      const hubName = r.requiredHubs.find((h) => o.via.kind === "hub" && h.hubId === o.via.hubId)!.name;
      const steps = g.devices.find((x) => x.slotId === o.slotId)!.steps.join(" ");
      expect(steps).toContain(hubName);
    }
  });

  it("gives every room a checklist, with the electrician flag for permanent installs", () => {
    for (const room of sampleHome.rooms) {
      expect(g.rooms.find((x) => x.roomId === room.id)!.checklist.length).toBeGreaterThan(0);
    }
    for (const d of g.devices.filter((d) => d.permanent)) {
      expect(d.steps.join(" ")).toContain(ELECTRICIAN_MESSAGE);
    }
    expect(g.devices.some((d) => d.permanent)).toBe(true);
  });

  it("lists hub setup steps for each required hub", () => {
    for (const h of r.requiredHubs) {
      expect(g.hubs.find((x) => x.hubId === h.hubId)!.steps.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("connection guide with the user's picks", () => {
  it("guides the chosen product instead of the recommended one", () => {
    const r = plan(sampleHome, "home-assistant");
    const slot = r.slots.find((s) => r.offerings.filter((o) => o.slotId === s.id).length > 1)!;
    const alt = r.offerings.find((o) => o.slotId === slot.id && !o.recommended)!;
    const g = buildGuide(r, undefined, { [slot.id]: alt.productId });
    expect(g.devices.find((d) => d.slotId === slot.id)!.productId).toBe(alt.productId);
  });
});

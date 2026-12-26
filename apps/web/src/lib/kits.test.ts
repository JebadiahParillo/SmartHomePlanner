import { describe, expect, it } from "vitest";
import { plan } from "@shp/engine";
import { KITS, homeFromKit } from "./wizard";

describe.each(KITS.map((k) => [k.id, k] as const))("starter kit %s", (_id, kit) => {
  it.each(["home-assistant", "apple-home", "google-home", "amazon-alexa", "smartthings"])("plans cleanly in %s", (eco) => {
    const r = plan(homeFromKit(kit), eco);
    const bad = r.warnings.filter((w) => w.code === "NO_MATCH" || w.code === "UNSUPPORTED_PROTOCOL");
    expect(bad.map((w) => w.message)).toEqual([]);
    for (const o of r.offerings.filter((o) => o.recommended)) expect(o.needsExtraHub).toBe(false);
  });
});

describe("use-case presets", () => {
  const ids = ["aging-in-place", "voice-first", "pets-and-kids", "security-first"];
  it("are offered as kits, with plain titles", () => {
    for (const id of ids) {
      const k = KITS.find((x) => x.id === id);
      expect(k, id).toBeDefined();
      expect(k!.title.length).toBeGreaterThan(3);
      expect(k!.blurb).not.toMatch(/medical|clinical|diagnos|cure/i);
    }
  });
  it("each fill the plan with devices the person's goals allow", () => {
    for (const id of ids) {
      const home = homeFromKit(KITS.find((x) => x.id === id)!);
      expect(home.rooms.length, id).toBeGreaterThan(0);
      expect(home.rooms.some((r) => r.needs.length > 0), id).toBe(true);
    }
  });
  it("aging in place watches the night route and the bathroom", () => {
    const home = homeFromKit(KITS.find((x) => x.id === "aging-in-place")!);
    const needs = (name: string) => home.rooms.find((r) => r.name === name)?.needs.map((n) => n.needId) ?? [];
    expect(needs("Hallway")).toContain("motion-detection");
    expect(needs("Bathroom")).toContain("motion-detection");
    expect(home.rooms.flatMap((r) => r.needs.map((n) => n.needId))).toContain("smoke-co-alarm");
  });
});

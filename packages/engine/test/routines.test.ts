import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { sampleHome } from "../src/sample-home";
import { suggestRoutines } from "../src/routines";
import type { Home } from "../src/schema";

const home = (needIds: string[]): Home => ({
  name: "t",
  defaults: { installPreference: "temporary", hasNeutral: "unknown" },
  rooms: [{ id: "r", name: "Room", needs: needIds.map((needId) => ({ needId, quantity: 1 })) }],
});

describe("suggestRoutines", () => {
  it("suggests 3 to 6 routines for the sample home", () => {
    const r = suggestRoutines(plan(sampleHome, "home-assistant"));
    expect(r.length).toBeGreaterThanOrEqual(3);
    expect(r.length).toBeLessThanOrEqual(6);
  });

  it("only uses devices that are in the plan and can do the job", () => {
    const result = plan(sampleHome, "apple-home");
    const classOf = new Map(result.slots.map((s) => [s.id, s.deviceClass]));
    for (const routine of suggestRoutines(result)) {
      expect(routine.devices.length, routine.id).toBeGreaterThan(0);
      for (const d of routine.devices) expect(classOf.has(d.slotId), routine.id).toBe(true);
    }
  });

  it("suggests nothing that needs a device the plan lacks", () => {
    const ids = suggestRoutines(plan(home(["door-window-open"]), "google-home")).map((r) => r.id);
    expect(ids).toContain("door-open-alert");
    expect(ids).not.toContain("lights-at-sunset");
    expect(ids).not.toContain("leak-alert");
    expect(ids).not.toContain("night-light");
    expect(suggestRoutines(plan(home([]), "google-home"))).toEqual([]);
  });

  it("combines a sensor with a light for the motion night light", () => {
    const r = suggestRoutines(plan(home(["motion-detection", "dimmable-ceiling-light"]), "home-assistant")).find((x) => x.id === "night-light")!;
    expect(r.devices.map((d) => d.deviceName)).toHaveLength(2);
  });

  it("skips slots where no product matched", () => {
    const result = plan(home(["leak-detection"]), "home-assistant");
    const empty = { ...result, offerings: [] };
    expect(suggestRoutines(empty)).toEqual([]);
  });

  it("gives written steps for Home Assistant, Apple Home and Google Home, and says so when it has none", () => {
    for (const eco of ["home-assistant", "apple-home", "google-home"]) {
      for (const r of suggestRoutines(plan(sampleHome, eco))) {
        expect(r.steps?.length, `${eco} ${r.id}`).toBeGreaterThanOrEqual(3);
        expect(r.steps!.join(" ")).not.toMatch(/\{|\}/);
      }
    }
    for (const eco of ["amazon-alexa", "smartthings"]) {
      for (const r of suggestRoutines(plan(sampleHome, eco))) expect(r.steps, eco).toBeNull();
    }
  });

  it("marks steps as not yet checked against the current app", () => {
    for (const r of suggestRoutines(plan(sampleHome, "apple-home"))) expect(r.stepsChecked).toBe(false);
  });
});

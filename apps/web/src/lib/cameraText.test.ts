import { describe, expect, it } from "vitest";
import { plan, sampleHomes } from "@shp/engine";
import { choosePicks } from "./picks";
import { cameraAlternatives, cameraLines, cameraPlan, recordingLabel } from "./cameraText";

const home = sampleHomes.find((s) => s.id === "security-first")!.home;
const result = plan(home, "google-home");
const summary = choosePicks(result, 1, {}, {});

describe("cameraText", () => {
  it("builds the camera plan from the picked products", () => {
    const cs = cameraPlan(result, summary, "1080p")!;
    expect(cs.cameras).toBeGreaterThan(0);
    expect(cs.rows.every((r) => r.name)).toBe(true);
  });

  it("returns null for a home with no cameras", () => {
    const h = { ...home, rooms: [{ id: "r", name: "R", needs: [{ needId: "door-window-open" }] }] };
    const r = plan(h, "google-home");
    expect(cameraPlan(r, choosePicks(r, 1, {}, {}), "1080p")).toBeNull();
  });

  it("says storage options are not checked rather than guessing", () => {
    expect(recordingLabel({ options: null, basis: "unchecked", source: null, checked: null })).toMatch(/not checked/i);
    expect(recordingLabel({ options: ["sd-card", "cloud"], basis: "maker", source: "https://x.example", checked: "2026-12-01" })).toBe("SD card, cloud (maker's page, checked 2026-12-01)");
  });

  it("only offers local-first alternatives for camera slots", () => {
    const alts = cameraAlternatives(result, summary);
    const cameraSlots = new Set(cameraPlan(result, summary, "1080p")!.rows.map((r) => r.slotId));
    for (const a of alts) expect(cameraSlots.has(a.slotId)).toBe(true);
  });

  it("writes copy lines that label the estimate and add no prices", () => {
    const text = cameraLines(cameraPlan(result, summary, "2k")!).join("\n");
    expect(text).toMatch(/estimate/i);
    expect(text).toMatch(/Mbps/);
    expect(text).not.toMatch(/\$/);
  });
});

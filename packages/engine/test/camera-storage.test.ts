import { describe, expect, it } from "vitest";
import { cameraRules, cameraStorage, parseCameraRules } from "../src/cameraStorage";
import { catalogWith, product } from "./fixtures";

const cam = (id: string, over: Partial<Parameters<typeof product>[0]> = {}) =>
  product({ id, deviceClass: "outdoor-camera", protocols: ["wifi"], power: "mains", ...over });
const lamp = product({ id: "lamp", deviceClass: "smart-bulb" });
const src = { source: "https://example.com/x", checked: "2026-12-01" };

describe("camera rules data", () => {
  it("labels every bitrate as a rule of thumb or a spec, and refuses a bad source", () => {
    for (const q of ["1080p", "2k", "4k"] as const) expect(["spec", "rule-of-thumb"]).toContain(cameraRules.qualities[q].mbps.basis);
    const bad = JSON.parse(JSON.stringify(cameraRules));
    bad.qualities["1080p"].mbps.source = "not a url";
    expect(() => parseCameraRules(bad)).toThrow();
  });
});

describe("cameraStorage", () => {
  it("returns nothing when the plan has no camera or doorbell", () => {
    const c = catalogWith([lamp]);
    expect(cameraStorage([{ slotId: "s", roomName: "R", productId: "lamp", quantity: 2 }], c, { quality: "1080p" })).toBeNull();
  });

  it("does the arithmetic from the assumed bitrate: cameras × Mbps up, Mbps × 86400 / 8 / 1000 GB a day", () => {
    const c = catalogWith([cam("a"), lamp]);
    const r = cameraStorage([{ slotId: "s", roomName: "R", productId: "a", quantity: 3 }, { slotId: "t", roomName: "R", productId: "lamp", quantity: 5 }], c, { quality: "1080p" })!;
    expect(r.cameras).toBe(3);
    expect(r.uploadMbps).toBe(6);
    expect(r.gbPerDayEach).toBeCloseTo(21.6, 5);
    expect(r.gbPerDayTotal).toBeCloseTo(64.8, 5);
    expect(r.assumption.basis).toBe("rule-of-thumb");
  });

  it("compares against an upload speed only when one is given, keeping headroom", () => {
    const c = catalogWith([cam("a")]);
    const rows = [{ slotId: "s", roomName: "R", productId: "a", quantity: 4 }];
    expect(cameraStorage(rows, c, { quality: "2k" })!.upload).toBeNull();
    const fits = cameraStorage(rows, c, { quality: "2k", uploadMbps: 30 })!.upload!; // 16 needed, 24 allowed
    expect(fits).toMatchObject({ needed: 16, allowed: 24, fits: true });
    expect(cameraStorage(rows, c, { quality: "2k", uploadMbps: 15 })!.upload!.fits).toBe(false);
  });

  it("says storage options were not checked unless the catalog names them with a source", () => {
    const c = catalogWith([cam("a"), cam("b", { running: { recording: ["sd-card", "cloud"], subscription: "optional", subscriptionNote: "Plan adds clip history.", ...src } })]);
    const r = cameraStorage([{ slotId: "s", roomName: "R", productId: "a", quantity: 1 }, { slotId: "t", roomName: "R", productId: "b", quantity: 1 }], c, { quality: "1080p" })!;
    expect(r.rows[0]!.recording).toEqual({ options: null, basis: "unchecked", source: null, checked: null });
    expect(r.rows[1]!.recording).toMatchObject({ options: ["sd-card", "cloud"], basis: "maker", ...src });
    expect(r.rows[1]!.cloudRecording).toBe("optional");
    expect(r.rows[0]!.cloudRecording).toBe("unknown");
    expect(r.unchecked).toBe(1);
  });

  it("has no money anywhere: subscription costs stay ongoing and unpriced", () => {
    const r = cameraStorage([{ slotId: "s", roomName: "R", productId: "a", quantity: 1 }], catalogWith([cam("a")]), { quality: "4k" })!;
    expect(JSON.stringify(r)).not.toMatch(/price|\$|usd/i);
  });
});

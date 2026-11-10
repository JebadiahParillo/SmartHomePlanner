import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { oneRoom } from "./fixtures";

const ids = (r: ReturnType<typeof plan>) => r.offerings.map((o) => o.productId);

describe("cameras", () => {
  it("Home Assistant pairs HomeKit cameras directly (no hub)", () => {
    const r = plan(oneRoom([{ needId: "indoor-camera" }]), "home-assistant");
    expect(ids(r)).toContain("aqara-camera-hub-g3");
    expect(r.offerings.find((o) => o.productId === "aqara-camera-hub-g3")!.via).toEqual({ kind: "native" });
    expect(r.requiredHubs).toEqual([]);
  });

  it("Apple Home only offers HomeKit cameras, via a home hub", () => {
    const r = plan(oneRoom([{ needId: "indoor-camera" }]), "apple-home");
    expect(ids(r)).toEqual(["aqara-camera-hub-g3"]);
    expect(r.offerings[0]!.protocolUsed).toBe("homekit-wifi");
    expect(r.requiredHubs.map((h) => h.hubId)).toEqual(["hub-homepod-mini"]);
  });

  it("Google Home gets Wi-Fi cameras natively", () => {
    const r = plan(oneRoom([{ needId: "outdoor-camera" }]), "google-home");
    expect(ids(r)).toEqual(expect.arrayContaining(["eufy-solocam-s220", "ring-stick-up-cam-battery"]));
    expect(r.requiredHubs).toEqual([]);
  });

  it("hardwired cameras and doorbells get the electrician flag; battery ones don't", () => {
    const wired = plan(oneRoom([{ needId: "video-doorbell", installPreference: "permanent" }]), "google-home");
    expect(wired.warnings.map((w) => w.code)).toContain("ELECTRICIAN");
    const battery = plan(oneRoom([{ needId: "video-doorbell" }]), "google-home");
    expect(battery.warnings.map((w) => w.code)).not.toContain("ELECTRICIAN");
  });

  it("indoor cameras have no permanent option, so a permanent request falls back", () => {
    const r = plan(oneRoom([{ needId: "indoor-camera", installPreference: "permanent" }]), "google-home");
    expect(r.slots[0]!.installType).toBe("temporary");
    expect(r.warnings.map((w) => w.code)).toContain("INSTALL_FALLBACK");
  });
});

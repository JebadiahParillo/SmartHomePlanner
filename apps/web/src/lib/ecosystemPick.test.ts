import { describe, expect, it } from "vitest";
import { suggestEcosystem } from "./ecosystemPick";
import { ECOSYSTEM_COPY } from "../components/wizard/Steps";

describe("suggestEcosystem", () => {
  it("suggests Apple Home for an iPhone with no speaker", () => {
    const s = suggestEcosystem({ phone: "iphone", speaker: "none", tinker: false });
    expect(s.ecosystemId).toBe("apple-home");
    expect(s.reason).toMatch(/iPhone/);
  });
  it("suggests Google Home for an Android phone", () => {
    expect(suggestEcosystem({ phone: "android", speaker: "none", tinker: false }).ecosystemId).toBe("google-home");
  });
  it("suggests SmartThings for a Samsung phone", () => {
    expect(suggestEcosystem({ phone: "samsung", speaker: "none", tinker: false }).ecosystemId).toBe("smartthings");
  });
  it("lets a voice speaker you own beat the phone", () => {
    const s = suggestEcosystem({ phone: "iphone", speaker: "echo", tinker: false });
    expect(s.ecosystemId).toBe("amazon-alexa");
    expect(s.reason).toMatch(/Echo/);
    expect(suggestEcosystem({ phone: "android", speaker: "homepod", tinker: false }).ecosystemId).toBe("apple-home");
    expect(suggestEcosystem({ phone: "iphone", speaker: "nest", tinker: false }).ecosystemId).toBe("google-home");
  });
  it("suggests Home Assistant when you like to tinker, whatever else you own", () => {
    const s = suggestEcosystem({ phone: "iphone", speaker: "echo", tinker: true });
    expect(s.ecosystemId).toBe("home-assistant");
    expect(s.reason).toMatch(/setup|tinker/i);
  });
  it("always suggests an ecosystem the planner knows, with a plain-words reason", () => {
    for (const phone of ["iphone", "android", "samsung", "other"] as const)
      for (const speaker of ["none", "echo", "nest", "homepod"] as const)
        for (const tinker of [false, true]) {
          const s = suggestEcosystem({ phone, speaker, tinker });
          expect(Object.keys(ECOSYSTEM_COPY)).toContain(s.ecosystemId);
          expect(s.reason.length).toBeGreaterThan(20);
        }
  });
});

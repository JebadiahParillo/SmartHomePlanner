import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { defaultCatalog } from "../src/catalog";
import { wifiAdvice, wifiRules, parseWifiRules } from "../src/wifi";
import { sampleHomes } from "../src/sample-homes";
import type { Home } from "../src/schema";

const room = (id: string, needs: Array<{ needId: string; quantity?: number }>) => ({ id, name: id, needs });
const home = (rooms: ReturnType<typeof room>[]): Home => ({
  name: "T",
  defaults: { installPreference: "temporary", hasNeutral: "unknown" },
  rooms,
});
const advice = (h: Home, eco = "home-assistant", rules = wifiRules) => wifiAdvice(plan(h, eco), defaultCatalog, rules);

describe("wifi rules data", () => {
  it("labels every threshold as spec or rule of thumb, and watch comes before high", () => {
    for (const f of [wifiRules.wifiDevicesWatch, wifiRules.wifiDevicesHigh, wifiRules.camerasWatch]) {
      expect(f.value).toBeGreaterThan(0);
      expect(["spec", "rule-of-thumb"]).toContain(f.basis);
    }
    expect(wifiRules.wifiDevicesWatch.value).toBeLessThan(wifiRules.wifiDevicesHigh.value);
  });

  it("refuses thresholds in the wrong order", () => {
    const bad = JSON.parse(JSON.stringify(wifiRules));
    bad.wifiDevicesWatch.value = 99;
    expect(() => parseWifiRules(bad)).toThrow();
  });
});

describe("wifiAdvice", () => {
  it("returns null when the plan has no Wi-Fi device", () => {
    const h = home([room("a", [{ needId: "door-window-open" }])]); // Zigbee battery sensor in Home Assistant
    expect(advice(h)).toBeNull();
  });

  it("counts Wi-Fi devices by quantity and cameras separately", () => {
    const h = home([room("a", [{ needId: "outdoor-camera", quantity: 2 }]), room("b", [{ needId: "video-doorbell" }])]);
    const a = advice(h)!;
    expect(a).not.toBeNull();
    expect(a.cameras).toBe(3);
    expect(a.wifiDevices).toBeGreaterThanOrEqual(3);
  });

  it("stays quiet below the thresholds and warns above them", () => {
    const h = home([room("a", [{ needId: "outdoor-camera" }])]);
    expect(advice(h)!.level).toBe("ok");
    const tight = { ...wifiRules, wifiDevicesWatch: { ...wifiRules.wifiDevicesWatch, value: 1 }, wifiDevicesHigh: { ...wifiRules.wifiDevicesHigh, value: 2 } };
    const a = advice(home([room("a", [{ needId: "outdoor-camera", quantity: 2 }])]), "home-assistant", parseWifiRules(tight))!;
    expect(a.level).toBe("high");
    expect(a.reasons.join(" ")).toMatch(/mesh Wi-Fi|better router/i);
  });

  it("warns about cameras on their own once there are enough", () => {
    const rules = parseWifiRules({ ...wifiRules, camerasWatch: { ...wifiRules.camerasWatch, value: 1 } });
    const a = advice(home([room("a", [{ needId: "outdoor-camera" }])]), "home-assistant", rules)!;
    expect(a.level).toBe("watch");
    expect(a.reasons.join(" ")).toMatch(/camera/i);
  });

  it("words the result as guidance, not a promise", () => {
    const a = advice(home([room("a", [{ needId: "outdoor-camera" }])]))!;
    expect(a.disclaimer).toMatch(/not a (test|guarantee)|guidance/i);
    expect(a.disclaimer).toMatch(/router/i);
  });

  it("works on every sample home without throwing", () => {
    for (const s of sampleHomes) expect(() => wifiAdvice(plan(s.home, "home-assistant"), defaultCatalog)).not.toThrow();
  });
});

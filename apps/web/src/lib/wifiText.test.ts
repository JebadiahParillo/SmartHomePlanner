import { describe, expect, it } from "vitest";
import { plan, sampleHomes, wifiAdvice, wifiRules, parseWifiRules } from "@shp/engine";
import { wifiLines, wifiSummary } from "./wifiText";

const cams = sampleHomes.find((s) => s.id === "security-first")!;
const result = plan(cams.home, "home-assistant");
const tight = parseWifiRules({ ...wifiRules, camerasWatch: { ...wifiRules.camerasWatch, value: 1 } });

describe("wifiText", () => {
  it("writes nothing when the plan has no Wi-Fi device", () => {
    expect(wifiLines(null)).toEqual([]);
    expect(wifiSummary(null)).toBe("");
  });

  it("says nothing alarming when the load is fine", () => {
    const a = wifiAdvice(result, undefined, parseWifiRules({ ...wifiRules, camerasWatch: { ...wifiRules.camerasWatch, value: 99 }, wifiDevicesWatch: { ...wifiRules.wifiDevicesWatch, value: 98 }, wifiDevicesHigh: { ...wifiRules.wifiDevicesHigh, value: 99 } }))!;
    expect(wifiSummary(a)).toBe("");
  });

  it("flags a watch level in the summary and the copied lines", () => {
    const a = wifiAdvice(result, undefined, tight)!;
    expect(wifiSummary(a)).toMatch(/check/i);
    const text = wifiLines(a).join("\n");
    expect(text).toMatch(/Wi-Fi check/);
    expect(text).toMatch(/camera/i);
    expect(text).toMatch(/not a test/i);
  });
});

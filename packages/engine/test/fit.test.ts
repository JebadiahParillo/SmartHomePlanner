import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { fitChecks, fitRules, parseFitRules } from "../src/fit";
import type { Home } from "../src/schema";

const home = (needs: string[]): Home => ({
  name: "T",
  defaults: { installPreference: "permanent", hasNeutral: "unknown" },
  rooms: [{ id: "a", name: "Hall", needs: needs.map((needId) => ({ needId })) }],
});
const run = (needs: string[], answers: Record<string, string> = {}) => fitChecks(plan(home(needs), "home-assistant"), answers);

describe("fit rules data", () => {
  it("labels every check with where it comes from, and marks unchecked ones", () => {
    for (const c of fitRules.checks) {
      expect(["maker", "general-knowledge"]).toContain(c.basis);
      if (c.basis === "maker") {
        expect(c.source).not.toBeNull();
        expect(c.checked).not.toBeNull();
      }
    }
  });
  it("rejects a check with a maker basis and no source", () => {
    const bad = JSON.parse(JSON.stringify(fitRules));
    bad.checks[0].basis = "maker";
    bad.checks[0].source = null;
    expect(() => parseFitRules(bad)).toThrow();
  });
  it("never tells anyone to open or wire mains", () => {
    const text = JSON.stringify(fitRules).toLowerCase();
    expect(text).not.toMatch(/turn off the breaker|remove the faceplate|strip the wire/);
  });
});

describe("fitChecks", () => {
  it("asks nothing when no thermostat, lock or doorbell is in the plan", () => {
    expect(run(["door-window-open"])).toEqual([]);
  });
  it("asks only the questions for the needs that were chosen", () => {
    const ids = run(["thermostat"]).map((c) => c.needId);
    expect(new Set(ids)).toEqual(new Set(["thermostat"]));
  });
  it("starts unanswered and tells the person how to check", () => {
    for (const c of run(["thermostat", "door-lock", "video-doorbell"])) {
      expect(c.status).toBe("ask");
      expect(c.howToCheck.length).toBeGreaterThan(0);
    }
  });
  it("stops and sends a mains-voltage thermostat to a professional", () => {
    const c = run(["thermostat"], { "thermostat-voltage": "line" }).find((x) => x.id === "thermostat-voltage")!;
    expect(c.status).toBe("stop");
    expect(c.message).toMatch(/electrician|professional/i);
  });
  it("treats 'not sure' about voltage as a stop, not a pass", () => {
    const c = run(["thermostat"], { "thermostat-voltage": "unsure" }).find((x) => x.id === "thermostat-voltage")!;
    expect(c.status).toBe("stop");
  });
  it("passes low-voltage and warns when there is no C-wire", () => {
    const r = run(["thermostat"], { "thermostat-voltage": "low", "thermostat-cwire": "no" });
    expect(r.find((x) => x.id === "thermostat-voltage")!.status).toBe("ok");
    expect(r.find((x) => x.id === "thermostat-cwire")!.status).toBe("warn");
  });
  it("points a doorbell with no chime wiring to battery models in the catalog", () => {
    const c = run(["video-doorbell"], { "doorbell-wired": "no" }).find((x) => x.id === "doorbell-wired")!;
    expect(c.status).toBe("warn");
    expect(c.alternatives.length).toBeGreaterThan(0);
  });
  it("names the planned products a check affects", () => {
    const c = run(["video-doorbell"])[0]!;
    expect(c.affects[0]).toMatch(/Hall/);
  });
  it("ignores an answer that is not one of the options", () => {
    expect(run(["thermostat"], { "thermostat-voltage": "bogus" })[0]!.status).toBe("ask");
  });
});

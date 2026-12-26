import { describe, expect, it } from "vitest";
import type { Home } from "@shp/engine";
import { advise, setLightChoice, setLightAnswer, lightChoice } from "./bulbSwitch";

const home = (housing?: "rent" | "own", pref: "temporary" | "permanent" = "permanent"): Home => ({
  name: "t",
  defaults: { installPreference: pref, hasNeutral: "unknown", ...(housing ? { housing } : {}) },
  rooms: [{ id: "r", name: "Room", needs: [{ needId: "ceiling-light-onoff", quantity: 1 }] }],
});

describe("advise", () => {
  it("never recommends bulbs for a wall switch that is still flipped (owner)", () => {
    const a = advise({ housing: "own", use: "onoff", switchUsed: true });
    expect(a.pick).toBe("switch");
    expect(a.why).toMatch(/off/i);
  });
  it("renter who still flips the switch gets bulbs plus a way to keep the switch on", () => {
    const a = advise({ housing: "rent", use: "onoff", switchUsed: true });
    expect(a.pick).toBe("bulb");
    expect(a.why).toMatch(/lease/i);
    expect(a.why).toMatch(/switch (guard|cover)|tape|stays on/i);
  });
  it("colour or many lights per fixture favour bulbs even for owners", () => {
    expect(advise({ housing: "own", use: "colour", switchUsed: true }).pick).toBe("bulb");
  });
  it("switch not used: bulbs", () => {
    expect(advise({ housing: "own", use: "onoff", switchUsed: false }).pick).toBe("bulb");
  });
  it("always names the other choice and what it costs", () => {
    for (const housing of ["rent", "own", undefined] as const)
      for (const use of ["onoff", "colour"] as const)
        for (const switchUsed of [true, false]) {
          const a = advise({ housing, use, switchUsed });
          expect(a.otherWhy.length).toBeGreaterThan(10);
          expect(a.other).not.toBe(a.pick);
        }
  });
  it("says which answers it is using when something is unanswered", () => {
    expect(advise({ housing: undefined, use: "onoff", switchUsed: undefined }).why).toMatch(/assum|if/i);
  });
});

describe("one tap to switch the choice", () => {
  it("defaults to the room's install preference and flips to the other for one light only", () => {
    const h = home("own");
    expect(lightChoice(h, "r", "ceiling-light-onoff")).toBe("switch");
    const h2 = setLightChoice(h, "r", "ceiling-light-onoff", "bulb");
    expect(lightChoice(h2, "r", "ceiling-light-onoff")).toBe("bulb");
    expect(h2.rooms[0]!.needs[0]!.installPreference).toBe("temporary");
    expect(h.rooms[0]!.needs[0]!.installPreference).toBeUndefined();
  });
  it("stores answers on the light", () => {
    const h = setLightAnswer(home("own"), "r", "ceiling-light-onoff", { switchUsed: false, use: "colour" });
    expect(h.rooms[0]!.needs[0]).toMatchObject({ switchUsed: false, use: "colour" });
  });
});

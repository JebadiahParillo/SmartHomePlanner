import { describe, expect, it } from "vitest";
import { plan, SECURITY_DISCLAIMER, defaultCatalog } from "@shp/engine";
import raw from "../../../../data/products.json";
import { choosePicks } from "./picks";
import { NEED_COPY, ROOM_TEMPLATES, KITS, homeFromKit } from "./wizard";
import { securityFor, securityLines } from "./securityText";

const room = { id: "r", name: "Security station", needs: [{ needId: "door-window-open", quantity: 2 }, { needId: "alarm-keypad", quantity: 1 }, { needId: "alarm-siren", quantity: 1 }, { needId: "indoor-camera", quantity: 1 }] };
const home = { name: "t", defaults: { installPreference: "temporary" as const, hasNeutral: true }, rooms: [room] };
const result = plan(home, "smartthings");
const summary = choosePicks(result, 1, {}, {});

describe("security section", () => {
  it("builds from the picked products", () => {
    const s = securityFor(result, summary)!;
    expect(s.counts).toMatchObject({ entrySensors: 2, keypads: 1, sirens: 1, cameras: 1 });
    expect(s.gaps).toEqual([]);
  });
  it("is null when the plan has no security parts", () => {
    const h = { ...home, rooms: [{ id: "r", name: "R", needs: [{ needId: "lamp-control", quantity: 1 }] }] };
    const r = plan(h, "smartthings");
    expect(securityFor(r, choosePicks(r, 1, {}, {}))).toBeNull();
  });
  it("copy lines carry the disclaimer and say monitoring is not in the total", () => {
    const text = securityLines(securityFor(result, summary)!).join("\n");
    expect(text).toContain(SECURITY_DISCLAIMER);
    expect(text).toMatch(/on top of the total|not in the (one-time )?total/i);
  });
  it("new needs have plain wizard copy under the security goal, and a station template offers them", () => {
    for (const id of ["alarm-keypad", "alarm-siren"]) expect(NEED_COPY[id]?.goal).toBe("security");
    const t = ROOM_TEMPLATES.find((x) => x.id === "security-station")!;
    expect(t.needs.map((n) => n.needId)).toEqual(expect.arrayContaining(["alarm-keypad", "alarm-siren"]));
  });
  it("the shipped Z-Wave parts are marked unverified and skipped by the price search", () => {
    for (const id of ["aeotec-siren-6", "ring-alarm-keypad-gen2"]) {
      const p = defaultCatalog.products.find((x) => x.id === id)!;
      expect(p.datasheet).toBeNull();
      expect((raw as Array<{ id: string; priceSearch?: boolean }>).find((x) => x.id === id)?.priceSearch).toBe(false);
      expect(p.price.isExample).toBe(true);
    }
  });
  it("keeps the Security first kit as it was, since keypads and sirens are Z-Wave only", () => {
    const k = KITS.find((x) => x.id === "security-first")!;
    expect(homeFromKit(k).rooms.flatMap((r) => r.needs.map((n) => n.needId))).not.toContain("alarm-siren");
  });
});

describe("security section in an app that can't use Z-Wave", () => {
  it("says the requested keypad and siren could not be filled", () => {
    const r = plan(home, "apple-home");
    const s = securityFor(r, choosePicks(r, 1, {}, {}))!;
    expect(s.gaps.join(" ")).toMatch(/asked for a siren, but nothing/);
    expect(s.gaps.join(" ")).toMatch(/asked for a keypad, but nothing/);
  });
});

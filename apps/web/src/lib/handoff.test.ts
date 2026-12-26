import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { handoffPack, handoffText, HANDOFF_NOTICE } from "./handoff";

const build = (storePrices: Record<string, number> = {}) => {
  const result = plan(sampleHome, "home-assistant");
  const summary = choosePicks(result, 1, {}, {}, storePrices);
  return { result, summary, pack: handoffPack(sampleHome.name, result, summary) };
};

describe("installer handoff pack", () => {
  it("carries the not-electrical-advice notice and the example-price label", () => {
    const { pack } = build();
    expect(pack.notice).toBe(HANDOFF_NOTICE);
    expect(pack.notice).toMatch(/not electrical advice/i);
    expect(pack.priceNote).toMatch(/example prices/i);
    const text = handoffText(pack);
    expect(text).toContain(HANDOFF_NOTICE);
    expect(text).toMatch(/example prices/i);
  });

  it("lists in-wall mains devices as wiring jobs with the electrician flag, and keeps the rest apart", () => {
    const { pack, result, summary } = build();
    const living = pack.rooms.find((r) => r.roomName === "Living room")!;
    expect(living.wiring.length).toBeGreaterThan(0);
    for (const j of living.wiring) {
      expect(j.flag).toMatch(/licensed electrician/i);
      expect(summary.picks.get(j.slotId)!.offering.installType).toBe("permanent");
    }
    const wired = new Set(pack.rooms.flatMap((r) => r.wiring.map((j) => j.slotId)));
    const other = new Set(pack.rooms.flatMap((r) => r.noWiring.map((j) => j.slotId)));
    for (const id of wired) expect(other.has(id)).toBe(false);
    expect(wired.size + other.size).toBe(summary.picks.size);
    expect(result.slots.length).toBeGreaterThan(0);
  });

  it("notes the box: neutral, 3-way, and says load is not in our data", () => {
    const { pack } = build();
    const job = pack.rooms.flatMap((r) => r.wiring).find((j) => j.threeWay)!;
    expect(job.box.join(" ")).toMatch(/3-way/i);
    expect(job.box.join(" ")).toMatch(/neutral/i);
    expect(job.box.join(" ")).toMatch(/rated load/i);
  });

  it("says when a spec has not been checked against the maker", () => {
    const { pack } = build();
    const all = pack.rooms.flatMap((r) => [...r.wiring, ...r.noWiring]);
    const unchecked = all.find((j) => !j.datasheet)!;
    expect(unchecked.specs).toMatch(/not checked against the maker/i);
    const checked = all.find((j) => j.datasheet);
    if (checked) expect(checked.specs).toMatch(/checked against/i);
  });

  it("gives every room blank site-notes lines in the text version", () => {
    const { pack } = build();
    expect(handoffText(pack)).toContain("Site notes:");
  });
});

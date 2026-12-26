import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { matterView, matterLines } from "./matterCheck";

const build = (eco = "apple-home") => {
  const result = plan(sampleHome, eco);
  return { result, summary: choosePicks(result, 1, {}, {}) };
};

describe("matterView", () => {
  it("has one row per picked device, each in exactly one group", () => {
    const { result, summary } = build();
    const v = matterView(result, summary);
    expect(v.rows.length).toBe(summary.picks.size);
    expect(v.groups.reduce((n, g) => n + g.rows.length, 0)).toBe(v.rows.length);
  });

  it("never calls a product verified unless the catalog holds a maker fact", () => {
    const { result, summary } = build("google-home");
    const v = matterView(result, summary);
    for (const r of v.rows) if (r.basis !== "maker") expect(["claimed", "not-recorded"]).toContain(r.status);
  });

  it("lists matter claims as unverified and names no version", () => {
    const { result, summary } = build("google-home");
    const text = matterLines(matterView(result, summary)).join("\n");
    expect(text).toMatch(/firmware/i);
    expect(text).not.toMatch(/Matter 1\./);
    if (matterView(result, summary).rows.some((r) => r.status === "claimed")) expect(text).toMatch(/unverified/i);
  });
});

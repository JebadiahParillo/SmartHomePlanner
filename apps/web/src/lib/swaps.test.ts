import { describe, expect, it } from "vitest";
import { discontinuedPicks } from "./swaps";

describe("discontinuedPicks", () => {
  it("is empty when nothing you picked is discontinued", () => {
    expect(discontinuedPicks({ "a:b:0": "tapo-l535e" }, "home-assistant")).toEqual([]);
  });

  it("keeps a discontinued pick visible with a suggested swap and a reason", () => {
    const [n] = discontinuedPicks({ "living:x:0": "wiz-tunable-white-a19" }, "home-assistant");
    expect(n).toMatchObject({ slotId: "living:x:0", oldName: expect.stringContaining("WiZ"), swapId: "tapo-l535e" });
    expect(n!.why).toMatch(/./);
  });

  it("still reports a discontinued pick when no swap exists", () => {
    const [n] = discontinuedPicks({ s: "wiz-tunable-white-a19" }, "no-such-ecosystem");
    expect(n).toMatchObject({ slotId: "s", swapId: null });
  });
});

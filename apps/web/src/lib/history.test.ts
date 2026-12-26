import { describe, expect, it } from "vitest";
import { emptyPlan } from "./floorplan";
import { emptyHome } from "./wizard";
import { HISTORY_CAP, describeChange, jumpTo, newHistory, record, redo, redoable, undo, undoable, type Snapshot } from "./history";

const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  home: emptyHome(),
  ecosystemId: "apple-home",
  tier: 1,
  fewestHubs: true,
  goals: ["lights"],
  overrides: {},
  floorPlan: emptyPlan(),
  ...over,
});

describe("plan history", () => {
  it("undoes and redoes edits", () => {
    let h = newHistory(snap(), 0);
    h = record(h, snap({ tier: 2 }), 10_000);
    h = record(h, snap({ tier: 3 }), 20_000);
    expect(undoable(h)).toBe(true);
    h = undo(h);
    expect(h.versions[h.index]!.snap.tier).toBe(2);
    h = undo(h);
    expect(h.versions[h.index]!.snap.tier).toBe(1);
    expect(undoable(h)).toBe(false);
    expect(redoable(h)).toBe(true);
    h = redo(h);
    expect(h.versions[h.index]!.snap.tier).toBe(2);
  });

  it("ignores a snapshot equal to the current one (so applying an undo records nothing)", () => {
    let h = newHistory(snap(), 0);
    h = record(h, snap({ tier: 2 }), 10_000);
    h = undo(h);
    expect(record(h, snap(), 20_000)).toBe(h);
  });

  it("a new edit after undo drops the redo branch", () => {
    let h = newHistory(snap(), 0);
    h = record(h, snap({ tier: 2 }), 10_000);
    h = undo(h);
    h = record(h, snap({ tier: 3 }), 20_000);
    expect(redoable(h)).toBe(false);
    expect(h.versions.map((v) => v.snap.tier)).toEqual([1, 3]);
  });

  it("merges a burst of quick edits into one step", () => {
    let h = newHistory(snap(), 0);
    h = record(h, snap({ tier: 2 }), 10_000);
    h = record(h, snap({ tier: 3 }), 10_300);
    expect(h.versions).toHaveLength(2);
    expect(h.versions[1]!.snap.tier).toBe(3);
    expect(undo(h).versions[0]!.snap.tier).toBe(1);
  });

  it("keeps at most HISTORY_CAP versions, dropping the oldest", () => {
    let h = newHistory(snap({ tier: 0 }), 0);
    for (let i = 1; i <= HISTORY_CAP + 20; i++) h = record(h, snap({ tier: i }), i * 10_000);
    expect(h.versions).toHaveLength(HISTORY_CAP);
    expect(h.versions[h.index]!.snap.tier).toBe(HISTORY_CAP + 20);
    expect(h.versions[0]!.snap.tier).toBe(21);
  });

  it("restores any listed version", () => {
    let h = newHistory(snap(), 0);
    h = record(h, snap({ tier: 2 }), 10_000);
    h = record(h, snap({ tier: 3 }), 20_000);
    h = jumpTo(h, 0);
    expect(h.versions[h.index]!.snap.tier).toBe(1);
    expect(redoable(h)).toBe(true);
  });

  it("describes changes in plain words", () => {
    const a = snap();
    const withRoom = snap({ home: { ...a.home, rooms: [{ id: "k", name: "Kitchen", needs: [] }] } });
    expect(describeChange(a, withRoom)).toBe("Added room Kitchen");
    expect(describeChange(withRoom, a)).toBe("Removed room Kitchen");
    expect(describeChange(a, snap({ tier: 2 }))).toBe("Changed budget level");
    expect(describeChange(a, snap({ ecosystemId: "alexa" }))).toBe("Changed ecosystem");
    expect(describeChange(a, snap({ overrides: { x: "y" } }))).toBe("Picked a different product");
    const renamed = snap({ home: { ...a.home, rooms: [{ id: "k", name: "Den", needs: [] }] } });
    expect(describeChange(withRoom, renamed)).toBe("Edited rooms and devices");
  });
});

describe("second ecosystem in undo", () => {
  it("names the change and undoes it", () => {
    expect(describeChange(snap(), snap({ secondEcosystemId: "amazon-alexa" }))).toBe("Changed second ecosystem");
    let h = newHistory(snap(), 0);
    h = record(h, snap({ secondEcosystemId: "amazon-alexa" }), 10_000);
    h = undo(h);
    expect(h.versions[h.index]!.snap.secondEcosystemId ?? null).toBeNull();
  });
});

import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { moveIndex, typeAhead } from "./dropdown";

describe("dropdown keys", () => {
  it("moves with the arrows and stops at the ends", () => {
    expect(moveIndex("ArrowDown", 0, 3)).toBe(1);
    expect(moveIndex("ArrowDown", 2, 3)).toBe(2);
    expect(moveIndex("ArrowUp", 1, 3)).toBe(0);
    expect(moveIndex("ArrowUp", 0, 3)).toBe(0);
  });
  it("jumps with Home and End and ignores other keys", () => {
    expect(moveIndex("Home", 2, 4)).toBe(0);
    expect(moveIndex("End", 0, 4)).toBe(3);
    expect(moveIndex("PageDown", 0, 4)).toBeNull();
    expect(moveIndex("ArrowDown", 0, 0)).toBeNull();
  });
});

describe("type-ahead", () => {
  const labels = ["To buy", "Bought", "Installed", "Paired"];
  it("finds the next label that starts with the typed letters, ignoring case", () => {
    expect(typeAhead(labels, "i", 0)).toBe(2);
    expect(typeAhead(labels, "PA", 0)).toBe(3);
  });
  it("cycles through labels that share a first letter when one letter repeats", () => {
    const l = ["Bought", "Brown", "Blue"];
    expect(typeAhead(l, "b", 0)).toBe(1);
    expect(typeAhead(l, "b", 2)).toBe(0);
  });
  it("returns null when nothing matches", () => {
    expect(typeAhead(labels, "z", 0)).toBeNull();
  });
});

describe("every dropdown on the site is the rounded one", () => {
  const files: string[] = [];
  const walk = (dir: URL) => {
    for (const name of readdirSync(dir)) {
      const u = new URL(name + (statSync(new URL(name, dir)).isDirectory() ? "/" : ""), dir);
      if (u.pathname.endsWith("/")) walk(u);
      else if (/\.tsx$/.test(name)) files.push(u.pathname);
    }
  };
  walk(new URL("../", import.meta.url));
  it("has no native select left outside the component", () => {
    const offenders = files.filter((f) => !f.endsWith("/Dropdown.tsx") && /<select[\s>]/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
  it("gives the component rounded corners, a chevron and listbox roles", () => {
    const src = readFileSync(new URL("../components/Dropdown.tsx", import.meta.url), "utf8");
    expect(src).toContain('role="listbox"');
    expect(src).toContain('role="option"');
    expect(src).toContain('aria-haspopup="listbox"');
    expect(src).toContain("ChevronDown");
    expect(src).toMatch(/rounded-(xl|2xl)/);
  });
});

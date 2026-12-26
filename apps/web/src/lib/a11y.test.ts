import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const css = read("../index.css");

describe("accessibility basics in the stylesheet", () => {
  it("shows a visible focus ring for keyboard users", () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*3px/);
  });
  it("has a skip link that appears on focus", () => {
    expect(css).toMatch(/\.skip-link:focus/);
    expect(read("../App.tsx")).toContain('href="#main"');
    expect(read("../App.tsx")).toContain('id="main"');
  });
  it("turns off motion when the system asks for less", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(read("../main.tsx")).toContain('reducedMotion="user"');
  });
});

describe("the floor plan has no drag without a keyboard alternative", () => {
  const view = read("../components/HomeView.tsx");
  it("is not hidden from screen readers as one flat image", () => {
    expect(view).not.toMatch(/role="img"/);
  });
  it("lets every kind of draggable item take arrow keys and offers buttons too", () => {
    for (const kind of ["room", "opening", "hub", "device"]) expect(view).toContain(`kind: "${kind}"`);
    expect(view).toContain("onItemKey");
    expect(read("../components/NudgePad.tsx")).toContain("Move left");
  });
});

describe("names match what is on screen", () => {
  it("sample home buttons keep their visible words in their name", () => {
    expect(read("../components/Landing.tsx")).toContain("aria-label={`Open this home: ${c.title}`}");
  });
  it("the compare table has no empty header cell", () => {
    expect(read("../components/CompareDrawer.tsx")).not.toContain('<th className="w-28 p-2" />');
  });
});

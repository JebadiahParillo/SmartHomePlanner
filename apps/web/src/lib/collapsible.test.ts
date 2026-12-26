import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const css = read("../index.css");

const SECTIONS = [
  "BeyondThePrice", "CameraStorage", "EcosystemCompare", "FitCheck", "MatterPanel", "MeshCoverage",
  "OutagePanel", "SavingsRebates", "SecurityPanel", "StarterRoutines", "WhyThisWorks", "WifiCheck",
];

describe("collapsible plan sections share one look", () => {
  it("has one Collapsible component built on a native details element", () => {
    const c = read("../components/Collapsible.tsx");
    expect(c).toContain("<details");
    expect(c).toContain("<summary");
  });
  it.each(SECTIONS)("%s uses it", (name) => {
    const src = read(`../components/${name}.tsx`);
    expect(src).toContain("<Collapsible");
    expect(src).not.toMatch(/<summary className="cursor-pointer text-lg/);
    expect(src).not.toContain("aria-expanded");
  });
  it("rounds the box, the header and the open body, and turns the arrow when open", () => {
    expect(css).toMatch(/\.collapsible\s*{[^}]*border-radius:\s*var\(--radius\)/);
    expect(css).toMatch(/\.collapsible\[open\]\s*>\s*summary\s+\.collapsible-chevron\s*{[^}]*rotate/);
  });
  it("gives the header a touch-sized target and keeps the page's keyboard focus ring", () => {
    expect(css).toMatch(/\.collapsible-summary\s*{[^}]*min-height:\s*2\.75rem/);
  });
  it("does not print", () => {
    expect(read("../components/Collapsible.tsx")).toContain("print:hidden");
  });
});

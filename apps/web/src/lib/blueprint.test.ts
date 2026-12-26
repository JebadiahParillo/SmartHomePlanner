import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blueprint, contrast, type Palette } from "./blueprint";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const modes = ["light", "dark"] as const;

describe("contrast", () => {
  it("is 21 for black on white and 1 for the same colour", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#336699", "#336699")).toBeCloseTo(1, 5);
  });
});

describe.each(modes)("blueprint %s palette", (mode) => {
  const p: Palette = blueprint[mode];

  it.each(["foreground", "muted", "accent", "danger", "warning", "success"] as const)(
    "%s text is readable (4.5:1) on the page and on a card",
    (name) => {
      expect(contrast(p[name], p.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p[name], p.surface)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("puts readable text on the accent colour", () => {
    expect(contrast(p.accentForeground, p.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("draws borders that can be seen (1.5:1) against the page", () => {
    expect(contrast(p.border, p.background)).toBeGreaterThanOrEqual(1.5);
  });

  it("is what index.css actually sets, so the two cannot drift", () => {
    const block = css.match(new RegExp(`/\\* tokens:${mode} \\*/([\\s\\S]*?)/\\* end tokens \\*/`))?.[1] ?? "";
    expect(block).not.toBe("");
    const names: Record<keyof Palette, string> = {
      background: "--background", foreground: "--foreground", surface: "--surface", muted: "--muted",
      border: "--border", accent: "--accent", accentForeground: "--accent-foreground",
      danger: "--danger", warning: "--warning", success: "--success",
    };
    for (const [key, cssName] of Object.entries(names) as [keyof Palette, string][]) {
      expect(block).toContain(`${cssName}: ${p[key]};`);
    }
  });
});

describe("type and spacing tokens", () => {
  it("has a drafting grid and a lettering font for labels", () => {
    expect(blueprint.gridPx).toBe(24);
    expect(blueprint.fonts.label).toMatch(/mono/);
    expect(css).toContain(`--font-label: ${blueprint.fonts.label};`);
    expect(css).toContain(`--grid: ${blueprint.gridPx}px;`);
  });
});

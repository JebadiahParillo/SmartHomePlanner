import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { aurora, contrast, type Palette } from "./aurora";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const modes = ["light", "dark"] as const;

describe("contrast", () => {
  it("is 21 for black on white and 1 for the same colour", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#336699", "#336699")).toBeCloseTo(1, 5);
  });
});

describe.each(modes)("aurora %s palette", (mode) => {
  const p: Palette = aurora[mode];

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

describe("type and shape tokens", () => {
  it("sets the body and label fonts and the corner radius that index.css uses", () => {
    expect(css).toContain(`--font-sans: ${aurora.fonts.body};`);
    expect(css).toContain(`--font-label: ${aurora.fonts.label};`);
    expect(css).toContain(`--radius: ${aurora.radius};`);
  });
});

describe("motion", () => {
  it("drifts the background glow only for people who have not asked for less motion", () => {
    // The floating glow is decoration: it must stop under prefers-reduced-motion.
    expect(css).toMatch(/@keyframes\s+drift/);
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(reduced).toContain("animation-duration: 0.01ms !important");
    expect(reduced).toContain("animation-iteration-count: 1 !important");
  });
  it("has no blueprint grid left behind", () => {
    expect(css).not.toMatch(/--grid-line|tokens.*blueprint/i);
  });
});

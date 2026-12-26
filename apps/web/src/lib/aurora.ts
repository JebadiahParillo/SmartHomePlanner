/**
 * The aurora theme as data: one place that says what the colours, lettering and corners are.
 * index.css must set the same values (a test checks), because CSS has to exist before any script runs.
 * Light mode is a bright page with soft colour washes; dark mode is a deep night sky with a teal and violet glow.
 * Cards are frosted glass that float over a slowly drifting glow.
 */
export interface Palette {
  background: string;
  foreground: string;
  surface: string;
  muted: string;
  border: string;
  accent: string;
  accentForeground: string;
  /** Colour for must-know notes. */
  danger: string;
  warning: string;
  success: string;
}

export const aurora = {
  radius: "1rem",
  fonts: {
    body: '"Inter Variable", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    /** Small caps-style labels: the same face, wider spacing. */
    label: '"Inter Variable", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
  light: {
    background: "#f5f7fc",
    foreground: "#0c1430",
    surface: "#ffffff",
    muted: "#4a5478",
    border: "#b6bed8",
    accent: "#00757a",
    accentForeground: "#ffffff",
    danger: "#b42318",
    warning: "#8a5200",
    success: "#1d6b45",
  } satisfies Palette,
  dark: {
    background: "#060a1a",
    foreground: "#eef1ff",
    surface: "#10172f",
    muted: "#a7b0d4",
    border: "#323e6e",
    accent: "#2ee6d6",
    accentForeground: "#04161a",
    danger: "#ff8f87",
    warning: "#ffd166",
    success: "#6fe3a5",
  } satisfies Palette,
} as const;

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

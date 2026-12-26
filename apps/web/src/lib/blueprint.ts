/**
 * The blueprint theme as data: one place that says what the colours, lettering and grid are.
 * index.css must set the same values (a test checks), because CSS has to exist before any script runs.
 * Light mode is drafting vellum with blue ink; dark mode is the cyanotype sheet.
 */
export interface Palette {
  background: string;
  foreground: string;
  surface: string;
  muted: string;
  border: string;
  accent: string;
  accentForeground: string;
  /** Red-pencil colour for must-know notes. */
  danger: string;
  warning: string;
  success: string;
}

export const blueprint = {
  gridPx: 24,
  fonts: {
    body: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    /** Drafting-style lettering for labels, dimensions and the title block. */
    label: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
  },
  light: {
    background: "#f3f6fa",
    foreground: "#0f2742",
    surface: "#ffffff",
    muted: "#4a6382",
    border: "#a9bdd4",
    accent: "#155fa0",
    accentForeground: "#ffffff",
    danger: "#b3261e",
    warning: "#8a5200",
    success: "#1f6b45",
  } satisfies Palette,
  dark: {
    background: "#0b2545",
    foreground: "#e8f1fb",
    surface: "#10325c",
    muted: "#a9c1dc",
    border: "#3a6598",
    accent: "#7fc4ff",
    accentForeground: "#0b2545",
    danger: "#ff9a92",
    warning: "#ffd166",
    success: "#7fe0a8",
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

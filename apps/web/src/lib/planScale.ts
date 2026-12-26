/** Smallest sizes, in screen pixels, that floor plan labels may be drawn at (phones included). */
export const LABEL_MIN_PX = { room: 15, price: 13, device: 12, hub: 12 } as const;

/** Drawing units per screen pixel: the SVG's viewBox width over how wide it is on screen. */
export function unitsPerPx(viewBoxWidth: number, pixelWidth: number): number {
  return pixelWidth > 0 && viewBoxWidth > 0 ? viewBoxWidth / pixelWidth : 1;
}

/** A font size in drawing units: the design size, or the minimum on screen, whichever is larger. */
export function textSize(designUnits: number, minPx: number, upp: number): number {
  return Math.max(designUnits, minPx * upp);
}

/** A short device label for the plan: whole words where it can, else cut and marked with an ellipsis. */
export function shortLabel(name: string, max = 16): string {
  if (name.length <= max) return name;
  const words = name.split(" ");
  let out = words[0]!;
  if (out.length > max) return `${out.slice(0, max)}…`;
  for (const w of words.slice(1)) {
    if (`${out} ${w}`.length > max) break;
    out += ` ${w}`;
  }
  return `${out}…`;
}

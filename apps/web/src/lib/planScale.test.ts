import { describe, expect, it } from "vitest";
import { shortLabel, textSize, unitsPerPx, LABEL_MIN_PX } from "./planScale";

describe("floor plan label scaling", () => {
  it("converts drawing units to screen pixels", () => {
    expect(unitsPerPx(1200, 600)).toBe(2);
    expect(unitsPerPx(1200, 0)).toBe(1); // not measured yet
  });

  it("keeps every label at least its minimum size on screen", () => {
    for (const w of [360, 720, 1280]) {
      const upp = unitsPerPx(1400, w);
      for (const min of Object.values(LABEL_MIN_PX)) {
        expect(textSize(10, min, upp) / upp).toBeGreaterThanOrEqual(min - 1e-9);
      }
    }
  });

  it("does not shrink text that is already big enough", () => {
    expect(textSize(30, 12, 1)).toBe(30);
  });

  it("shortens long device names without cutting words in half", () => {
    expect(shortLabel("Smart bulb")).toBe("Smart bulb");
    expect(shortLabel("Video doorbell with chime")).toBe("Video doorbell…");
    expect(shortLabel("Extraordinarilylongwordhere")).toBe("Extraordinarilyl…");
  });
});

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FitDiagram } from "../components/FitDiagram";
import { fitDiagrams } from "./fitDiagrams";

const rules = JSON.parse(readFileSync(new URL("../../../../data/fit-rules.json", import.meta.url), "utf8"));
const ids: string[] = (rules.checks ?? rules).map((c: { id: string }) => c.id);

describe("fit check diagrams", () => {
  it("covers every fit question with a diagram or a stated reason", () => {
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const d = fitDiagrams[id]!;
      expect(d, id).toBeDefined();
      if ("none" in d) expect(d.none.length, id).toBeGreaterThan(10);
      else {
        expect(d.alt.length, id).toBeGreaterThan(30);
        expect(d.caption.length, id).toBeGreaterThan(10);
      }
    }
  });
  it("renders a labelled, collapsed-by-default inline SVG that scales to the page width", () => {
    for (const id of ids) {
      const d = fitDiagrams[id]!;
      if ("none" in d) continue;
      const html = renderToStaticMarkup(<FitDiagram id={id} />);
      expect(html).toMatch(/<details/);
      expect(html).not.toMatch(/<details[^>]* open/);
      expect(html).toContain("<svg");
      expect(html).toContain('role="img"');
      expect(html).toContain(`aria-label="${d.alt.replace(/&/g, "&amp;")}"`);
      expect(html).toContain("viewBox");
      expect(html).not.toMatch(/<image|<img|href="http/);
    }
  });
  it("renders nothing for an unknown id", () => {
    expect(renderToStaticMarkup(<FitDiagram id="nope" />)).toBe("");
  });
  it("never tells people to open a wall box or work on mains wiring", () => {
    const text = JSON.stringify(fitDiagrams).toLowerCase();
    expect(text).not.toMatch(/(?<!don.t )open (the|your) (wall|junction|electrical)|remove the (wall|cover)|unscrew|touch the wires|disconnect/);
  });
});

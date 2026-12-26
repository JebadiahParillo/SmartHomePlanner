import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { NEUTRAL_GUIDE, notSureAdvice } from "./wiring";
import { plainNotes } from "./notes";

describe("neutral wire guide", () => {
  const all = [NEUTRAL_GUIDE.intro, ...NEUTRAL_GUIDE.steps.flatMap((s) => [s.title, s.detail]), ...NEUTRAL_GUIDE.stop].join(" ").toLowerCase();

  it("starts with cutting power and proving it is off, before any step that opens the box", () => {
    const i = NEUTRAL_GUIDE.steps.findIndex((s) => /breaker/i.test(s.detail));
    const j = NEUTRAL_GUIDE.steps.findIndex((s) => /(cover|plate|screw)/i.test(s.detail));
    expect(i).toBeGreaterThanOrEqual(0);
    expect(j).toBeGreaterThan(i);
    expect(NEUTRAL_GUIDE.steps.some((s) => /(tester|test that|confirm)/i.test(s.detail))).toBe(true);
  });

  it("warns that a white wire is not always a neutral (switched hot)", () => {
    expect(all).toMatch(/switched/);
  });

  it("tells people when to stop and call a licensed electrician", () => {
    expect(NEUTRAL_GUIDE.stop.length).toBeGreaterThan(0);
    expect(all).toMatch(/licensed electrician/);
  });

  it("illustrates the tester step and both outcomes, each with alt text", () => {
    const figs = NEUTRAL_GUIDE.steps.map((s) => s.figure).filter(Boolean);
    expect(figs).toEqual(expect.arrayContaining(["tester", "box-neutral"]));
    for (const f of NEUTRAL_GUIDE.figures) expect(f.alt.length).toBeGreaterThan(30);
    expect(NEUTRAL_GUIDE.figures.map((f) => f.id).sort()).toEqual(["box-neutral", "box-no-neutral", "tester"]);
  });

  it("cites a safety body for testing before touching and for aluminum wiring", () => {
    const urls = NEUTRAL_GUIDE.sources.map((s) => s.url).join(" ");
    expect(urls).toMatch(/esfi\.org/);
    expect(urls).toMatch(/cpsc\.gov/);
  });

  it("names the warning signs that mean stop and get an electrician", () => {
    expect(all).toMatch(/warm/);
    expect(all).toMatch(/burning/);
  });

  it("cites its sources with links, and says it is not electrical advice", () => {
    expect(NEUTRAL_GUIDE.sources.length).toBeGreaterThanOrEqual(2);
    for (const s of NEUTRAL_GUIDE.sources) expect(s.url).toMatch(/^https:\/\//);
    expect(NEUTRAL_GUIDE.disclaimer).toMatch(/not electrical advice/i);
  });
});

describe("'not sure' result", () => {
  it("sample home: the Not-sure garage gets a plan with a clear next step", () => {
    const r = plan(sampleHome, "home-assistant");
    const note = plainNotes(r).find((n) => n.code === "NEUTRAL_UNKNOWN");
    expect(note).toBeDefined();
    expect(note!.detail).toMatch(/electrician/i);
    expect(note!.detail).toMatch(/without|no neutral|don't need/i);
  });

  it("says plainly when the chosen switch needs a neutral and offers the no-wiring way out", () => {
    const text = notSureAdvice({ allWorkEitherWay: false });
    expect(text).toMatch(/no.wiring|bulb|plug-in/i);
    expect(text).toMatch(/licensed electrician/i);
  });

  it("reassures when every pick works with or without a neutral", () => {
    expect(notSureAdvice({ allWorkEitherWay: true })).toMatch(/either way|with or without/i);
  });
});

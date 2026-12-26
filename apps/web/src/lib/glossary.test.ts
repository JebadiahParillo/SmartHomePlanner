import { describe, expect, it } from "vitest";
import { defaultCatalog } from "@shp/engine";
import { GLOSSARY, findTerm, segments } from "./glossary";
import { ECOSYSTEM_COPY } from "../components/wizard/Steps";

describe("glossary", () => {
  it("explains the terms people trip on, each with a meaning and a why-you-care line", () => {
    for (const t of ["Matter", "Thread", "hub", "bridge", "neutral wire", "Zigbee", "Z-Wave"]) expect(findTerm(t), t).toBeDefined();
    for (const e of GLOSSARY) {
      expect(e.meaning.length, e.term).toBeGreaterThan(20);
      expect(e.why.length, e.term).toBeGreaterThan(10);
      expect(e.meaning.split(/\s+/).length, e.term).toBeLessThan(40); // plain and short
    }
  });

  it("has no duplicate terms or aliases", () => {
    const all = GLOSSARY.flatMap((e) => [e.term, ...(e.aliases ?? [])].map((s) => s.toLowerCase()));
    expect(new Set(all).size).toBe(all.length);
  });

  it("covers every protocol the app can name", () => {
    for (const p of defaultCatalog.protocols) expect(segments(p.name).some((s) => s.entry), p.name).toBe(true);
  });

  it("splits text so only the first use of a term is marked", () => {
    const parts = segments("A hub talks to the hub app. Matter needs a neutral wire.");
    expect(parts.map((p) => p.text).join("")).toBe("A hub talks to the hub app. Matter needs a neutral wire.");
    expect(parts.filter((p) => p.entry).map((p) => p.text)).toEqual(["hub", "Matter", "neutral wire"]);
  });

  it("matches whole words only and keeps the original spelling", () => {
    expect(segments("hubbub and thread count").filter((p) => p.entry).map((p) => p.text)).toEqual([]);
    expect(segments("Thread network").find((p) => p.entry)?.entry?.term).toBe("Thread");
    expect(segments("Zigbee, Z-Wave.").filter((p) => p.entry).map((p) => p.text)).toEqual(["Zigbee", "Z-Wave"]);
  });

  it("keeps jargon out of ecosystem blurbs, which sit inside tappable cards", () => {
    const jargon = /\b(Matter|Thread|Zigbee|Z-Wave|hub|bridge|neutral wire)\b/;
    for (const [id, c] of Object.entries(ECOSYSTEM_COPY)) expect(c.blurb, id).not.toMatch(jargon);
    expect(defaultCatalog.ecosystems.length).toBeGreaterThan(0);
  });
});

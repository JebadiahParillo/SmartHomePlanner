import { describe, expect, it } from "vitest";
import { gradeLevel, longSentences, syllables } from "./readability";
import { en } from "./i18n/en";
import { FAQ, TRUST_POINTS, WHAT_YOU_GET } from "./landing";
import { GOALS, NEED_COPY } from "./wizard";

describe("readability helpers", () => {
  it("counts syllables roughly", () => {
    expect(syllables("home")).toBe(1);
    expect(syllables("device")).toBe(2);
    expect(syllables("compatible")).toBe(4);
  });
  it("grades simple text lower than dense text", () => {
    const simple = gradeLevel("Pick your rooms. Get a list. It is free.");
    const dense = gradeLevel("Interoperability between heterogeneous communication protocols necessitates considerable configuration.");
    expect(simple).toBeLessThan(5);
    expect(dense).toBeGreaterThan(14);
  });
  it("finds sentences over the word limit", () => {
    const long = Array.from({ length: 30 }, () => "word").join(" ") + ".";
    expect(longSentences(`Short one. ${long}`, 25)).toHaveLength(1);
    expect(longSentences("Short one. Another short one.", 25)).toHaveLength(0);
  });
});

/** Text a first-time visitor reads. Names of products or standards are not "hard words" to us, so the bar is a grade, not a score of 0. */
const MAX_GRADE = 9;
const MAX_SENTENCE_WORDS = 30;
const prose: Array<[string, string]> = [
  ...Object.entries(en).map(([k, v]) => [`i18n:${k}`, v] as [string, string]),
  ...WHAT_YOU_GET.map((w) => [`landing:${w.title}`, w.body] as [string, string]),
  ...TRUST_POINTS.map((w) => [`trust:${w.title}`, w.body] as [string, string]),
  ...FAQ.map((f) => [`faq:${f.q}`, f.a] as [string, string]),
  ...GOALS.map((g) => [`goal:${g.title}`, g.blurb] as [string, string]),
  ...Object.entries(NEED_COPY).map(([k, v]) => [`need:${k}`, v.blurb] as [string, string]),
];

describe("plain-language review of the English text", () => {
  // Sentences only: short labels with no full stop (a count line, a button) skew a grade.
  const long = prose.filter(([, t]) => t.split(/\s+/).length >= 10 && /[.!?]/.test(t));
  it("covers a meaningful amount of text", () => {
    expect(long.length).toBeGreaterThan(30);
  });
  it("keeps every passage at or under grade 9", () => {
    const bad = long.map(([k, t]) => [k, gradeLevel(t)] as const).filter(([, g]) => g > MAX_GRADE);
    expect(bad).toEqual([]);
  });
  it("keeps every sentence short", () => {
    const bad = long.flatMap(([k, t]) => longSentences(t, MAX_SENTENCE_WORDS).map((s) => `${k}: ${s}`));
    expect(bad).toEqual([]);
  });
});

describe("plain-language review of all the English text the lib files export", () => {
  // Text from sourced data files (maker or agency wording) is quoted as found and is not graded here.
  const mods = import.meta.glob(["./*.ts", "!./*.test.ts", "!./i18n.ts", "!./readability.ts"], { eager: true }) as Record<string, Record<string, unknown>>;
  const found: Array<[string, string]> = [];
  const seen = new Set<string>();
  const walk = (v: unknown, path: string, depth: number) => {
    if (depth > 6) return;
    if (typeof v === "string") {
      if (v.split(/\s+/).length >= 10 && /[.!?]/.test(v) && !seen.has(v)) (seen.add(v), found.push([path, v]));
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, depth + 1));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`, depth + 1);
  };
  for (const [file, m] of Object.entries(mods)) for (const [name, v] of Object.entries(m)) if (typeof v !== "function") walk(v, `${file}:${name}`, 0);

  it("finds plenty of text to grade", () => {
    expect(found.length).toBeGreaterThan(80);
  });
  it("keeps it at or under grade 10, and every sentence short", () => {
    const hard = found.map(([p, t]) => [p, gradeLevel(t)] as const).filter(([, g]) => g > 10);
    expect(hard).toEqual([]);
    expect(found.flatMap(([p, t]) => longSentences(t, MAX_SENTENCE_WORDS).map((s) => `${p}: ${s}`))).toEqual([]);
  });
});

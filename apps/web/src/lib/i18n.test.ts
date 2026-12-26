import { beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALES, LOCALE_KEY, MUST_TRANSLATE, catalogs, parseLocale, readLocale, translate, writeLocale } from "./i18n";
import { en } from "./i18n/en";
import { es } from "./i18n/es";
import { landingLists } from "./landing";
import { blockerKey, blockerFor, emptyHome } from "./wizard";

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

describe("translate", () => {
  it("returns the English text for English", () => {
    expect(translate("en", "nav.back")).toBe(en["nav.back"]);
  });
  it("returns the Spanish text when there is one", () => {
    expect(translate("es", "nav.back")).toBe(es["nav.back"]);
    expect(es["nav.back"]).not.toBe(en["nav.back"]);
  });
  it("falls back to English for a key with no translation", () => {
    const missing = Object.keys(en).find((k) => !(k in es));
    // The pilot leaves some text in English on purpose, so at least one key is missing.
    expect(missing).toBeDefined();
    expect(translate("es", missing as keyof typeof en)).toBe(en[missing as keyof typeof en]);
  });
  it("fills in {placeholders}", () => {
    expect(translate("en", "step.of", { n: 2, total: 4, name: "Rooms" })).toBe("Step 2 of 4: Rooms");
    expect(translate("es", "step.of", { n: 2, total: 4, name: "Habitaciones" })).toContain("2");
  });
  it("shows the key itself rather than nothing when a key is unknown", () => {
    expect(translate("en", "no.such.key" as never)).toBe("no.such.key");
  });
});

describe("catalogs", () => {
  it("has no Spanish key that English lacks", () => {
    expect(Object.keys(es).filter((k) => !(k in en))).toEqual([]);
  });
  it("keeps the same {placeholders} in every translation", () => {
    for (const [k, v] of Object.entries(es)) expect(vars(v), k).toEqual(vars(en[k as keyof typeof en]));
  });
  it("translates the safety, price and 'not confirmed' wording, never leaves it to fall back", () => {
    expect(MUST_TRANSLATE.length).toBeGreaterThan(5);
    for (const k of MUST_TRANSLATE) expect(k in es, k).toBe(true);
  });
  it("does not translate the privacy page (its promises need a checked translation)", () => {
    expect(Object.keys(es).filter((k) => k.startsWith("privacy."))).toEqual([]);
  });
  it("lists a name for every catalog and says the translation is unreviewed", () => {
    expect(LOCALES.map((l) => l.id)).toEqual(Object.keys(catalogs));
    expect(es["lang.unreviewed"]).toMatch(/nativ/i);
    expect(es["lang.unreviewed"]).toMatch(/ingl/i);
  });
  it("keeps the electrician caution and the example-price label in Spanish", () => {
    expect(es["faq.3.a"]).toMatch(/electricista/i);
    expect(es["bar.prices.example"]).toMatch(/ejemplo/i);
  });
});

describe("saved language", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
  });
  it("parses only known languages and defaults to English", () => {
    expect(parseLocale("es")).toBe("es");
    expect(parseLocale("fr")).toBe("en");
    expect(parseLocale(null)).toBe("en");
    expect(parseLocale(42)).toBe("en");
  });
  it("remembers the choice", () => {
    expect(readLocale()).toBe("en");
    writeLocale("es");
    expect(localStorage.getItem(LOCALE_KEY)).not.toBeNull();
    expect(readLocale()).toBe("es");
  });
  it("ignores a damaged saved value", () => {
    localStorage.setItem(LOCALE_KEY, "{bad");
    expect(readLocale()).toBe("en");
  });
});

describe("the screens use the catalogs", () => {
  it("builds the landing lists in the chosen language, with the same number of items", () => {
    const a = landingLists("en");
    const b = landingLists("es");
    expect(b.faq).toHaveLength(a.faq.length);
    expect(b.trust).toHaveLength(a.trust.length);
    expect(b.faq[3]!.a).toMatch(/electricista/i);
    expect(b.faq[3]!.a).not.toBe(a.faq[3]!.a);
  });
  it("gives the step blockers as keys, and English text for the older call", () => {
    expect(blockerKey("rooms", emptyHome())).toBe("blocker.rooms");
    expect(blockerFor("rooms", emptyHome())).toBe("Add at least one room");
    expect(translate("es", "blocker.rooms")).toBe("Añade al menos una habitación");
  });
});

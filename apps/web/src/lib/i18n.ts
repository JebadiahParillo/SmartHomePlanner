import { load, save } from "./storage";
import { en, type Key } from "./i18n/en";
import { es } from "./i18n/es";

export type Locale = "en" | "es";
export type { Key };

/** Languages offered in the picker. Each name is written in its own language so anyone can find theirs. */
export const LOCALES: Array<{ id: Locale; name: string }> = [
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
];

export const catalogs: Record<Locale, Partial<Record<Key, string>>> = { en, es };

export const LOCALE_KEY = "shp.locale";

/**
 * Text that carries a caution (price, compatibility, wiring, saving). A translation must never leave
 * these to fall back, because a reader would get the caution in a mix of languages or not at all.
 */
export const MUST_TRANSLATE: Key[] = [
  "save.failed",
  "bar.prices.snapshot",
  "bar.prices.example",
  "example.body",
  "gallery.lead",
  "trust.1.body",
  "trust.2.body",
  "faq.2.a",
  "faq.3.a",
  "faq.4.a",
  "faq.5.a",
  "lang.unreviewed",
];

export type Vars = Record<string, string | number>;

/** The text for a key in a language. Falls back to English, then to the key itself, so nothing is ever blank. */
export function translate(locale: Locale, key: Key, vars?: Vars): string {
  const text = catalogs[locale]?.[key] ?? en[key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;
}

/** "room" or "rooms", from the keys `word.<base>.one` and `word.<base>.other`. */
export function countWord(locale: Locale, base: "room" | "device", n: number): string {
  return translate(locale, `word.${base}.${n === 1 ? "one" : "other"}`);
}

export function parseLocale(raw: unknown): Locale {
  return LOCALES.some((l) => l.id === raw) ? (raw as Locale) : "en";
}

export function readLocale(): Locale {
  return parseLocale(load<unknown>(LOCALE_KEY, "en"));
}

export function writeLocale(locale: Locale): void {
  save(LOCALE_KEY, locale);
}

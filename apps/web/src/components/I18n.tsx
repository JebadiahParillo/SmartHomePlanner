import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { LOCALES, countWord, parseLocale, readLocale, translate, writeLocale, type Key, type Locale, type Vars } from "../lib/i18n";

interface I18n {
  locale: Locale;
  setLocale: (l: Locale) => void;
  /** Text for a key in the chosen language, English where it has no translation. */
  t: (key: Key, vars?: Vars) => string;
  /** "room" or "rooms" in the chosen language. */
  word: (base: "room" | "device", n: number) => string;
}

const Ctx = createContext<I18n>({ locale: "en", setLocale: () => {}, t: (k, v) => translate("en", k, v), word: (b, n) => countWord("en", b, n) });
export const useI18n = () => useContext(Ctx);

/** Holds the chosen language, remembers it on this device, and sets the page's `lang` for screen readers. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readLocale);
  useEffect(() => {
    document.documentElement.lang = locale;
    writeLocale(locale);
  }, [locale]);
  const value = useMemo<I18n>(
    () => ({ locale, setLocale: (l) => setLocaleState(parseLocale(l)), t: (k, v) => translate(locale, k, v), word: (b, n) => countWord(locale, b, n) }),
    [locale],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The language setting. Every name is written in its own language, and the label in both, so anyone can find it. */
export function LanguagePicker() {
  const { locale, setLocale, t } = useI18n();
  return (
    <label className="btn-soft touch print:hidden">
      <Languages size={14} aria-hidden="true" />
      <span className="sr-only">{locale === "en" ? t("lang.label") : `${t("lang.label")} / Language`}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(parseLocale(e.target.value))}
        className="cursor-pointer bg-transparent text-sm outline-none"
        data-testid="language-picker"
      >
        {LOCALES.map((l) => (
          <option key={l.id} value={l.id} lang={l.id}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Said in the chosen language, and in English, because a reader who needs the warning most may not read the translation well. */
export function TranslationNote() {
  const { locale, t } = useI18n();
  if (locale === "en") return null;
  return (
    <p role="note" className="mb-4 rounded-2xl border border-border p-3 text-sm text-muted print:hidden" data-testid="translation-note">
      {t("lang.unreviewed")}
      <span lang="en" className="mt-1 block">{translate("en", "lang.unreviewed")}</span>
    </p>
  );
}

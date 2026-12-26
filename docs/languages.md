# Languages and plain wording

The app shows its own words through `apps/web/src/lib/i18n/`.

- `en.ts` is the source. A key must exist here first. Text with no translation shows this English.
- `es.ts` is a Spanish pilot, written by Claude and **not checked by a native speaker**. The app says so on screen whenever a non-English language is chosen.
- The language is picked in the header, saved in this browser (`shp.locale`), and sets the page's `lang`.

## Add a language

1. Add it to `Locale` and `LOCALES` in `lib/i18n.ts`, and add a file like `es.ts`.
2. Translate every key in `MUST_TRANSLATE` (prices, compatibility, wiring and saving cautions). A test fails if one is missing.
3. Keep the same `{placeholders}` as English. A test checks that.
4. Have a native speaker check it before you drop the "not checked" line.

## Not translated on purpose

The privacy page, glossary, plan notes, wiring guide and product text stay English. Privacy promises and safety wording need a checked translation, not a pilot one.

## Plain wording

`lib/readability.test.ts` grades the English text (Flesch–Kincaid): catalog text must be grade 9 or lower, and all other English text exported from `lib/` grade 10 or lower, with no sentence over 30 words. It is a rough guide. Fix a failure by splitting sentences and using common words, but keep the cautions intact.

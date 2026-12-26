/** A rough reading-grade check for the English text. It is a guide, not a verdict: short labels and product names skew it. */

/** Syllables in one word, by counting vowel groups. Close enough to compare passages. */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function wordsOf(text: string): string[] {
  return text.split(/\s+/).filter((w) => /[a-z]/i.test(w));
}

/** Flesch–Kincaid grade level: about the school grade needed to read the text easily. */
export function gradeLevel(text: string): number {
  const words = wordsOf(text);
  const sentences = Math.max(1, sentencesOf(text).length);
  if (words.length === 0) return 0;
  const syl = words.reduce((s, w) => s + syllables(w), 0);
  return 0.39 * (words.length / sentences) + 11.8 * (syl / words.length) - 15.59;
}

/** Sentences with more than `max` words. */
export function longSentences(text: string, max: number): string[] {
  return sentencesOf(text).filter((s) => wordsOf(s).length > max);
}

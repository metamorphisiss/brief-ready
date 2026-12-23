/**
 * The vocabulary: how clients say things, one file per topic. tree/data holds what we ASK about
 * each point; these files hold what we RECOGNISE. To teach the app a new phrasing, add the
 * sentence to test/phrasings.test.ts, then the words here.
 */
export interface Words {
  /** Plain words and phrases. A single word also matches its plural. */
  words: string[];
  /** Regular expressions for phrasings a word list cannot catch. */
  patterns?: string[];
  loose?: Loose[];
}

/** Words that often mean something else: trusted only when the sentence passes `when`. */
export interface Loose {
  /** Regex alternatives, matched against the whole of what was found. */
  words: string;
  when: (sentence: string) => boolean;
}

/** A pattern that must stop at the end of a word. */
export const whole = (source: string) => source + "(?![\\p{L}\\p{N}])";

/** Several groups as one. */
export const all = (...groups: Words[]): Required<Words> => ({
  loose: groups.flatMap((g) => g.loose ?? []),
  words: [...new Set(groups.flatMap((g) => g.words))],
  patterns: [...new Set(groups.flatMap((g) => g.patterns ?? []))],
});

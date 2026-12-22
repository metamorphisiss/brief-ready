export const WORD_NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, fifty: 50, hundred: 100,
};

/** "5,00,000" or "50,000" or "1.5" to a number. */
export function parseNum(s: string): number {
  return Number(s.replace(/,/g, ""));
}

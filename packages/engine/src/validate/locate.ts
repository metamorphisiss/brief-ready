import type { Span } from "../types";

/** Collapse whitespace and keep a map from each normalised char back to the original offset. */
function normalise(s: string): { text: string; map: number[] } {
  const map: number[] = [];
  let text = "";
  let prevSpace = true;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (/\s/.test(c)) {
      if (!prevSpace) {
        text += " ";
        map.push(i);
        prevSpace = true;
      }
    } else {
      text += c;
      map.push(i);
      prevSpace = false;
    }
  }
  if (text.endsWith(" ")) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

/**
 * Find `quote` as a literal substring of `original` after whitespace normalisation
 * (case-sensitive). Returns the span in the ORIGINAL text, or null.
 */
export function locateQuote(original: string, quote: string): Span | null {
  const q = normalise(quote).text;
  if (q.length === 0) return null;
  const o = normalise(original);
  const at = o.text.indexOf(q);
  if (at === -1) return null;
  const start = o.map[at];
  const end = o.map[at + q.length - 1] + 1;
  return { start, end };
}

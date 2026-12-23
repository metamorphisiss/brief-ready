import type { Message } from "../types";

export interface Sentence {
  messageId: string;
  /** Offsets in the ORIGINAL paste. */
  start: number;
  end: number;
  text: string;
  role: Message["role"];
  timestamp?: string;
  order: number;
}

const ABBREV = /(?:\b(?:rs|mr|mrs|ms|dr|st|no|approx|e\.g|i\.e|etc|vs|inc|ltd|co)|\b[a-z])\.$/i;

/** Split each message into sentences with exact offsets into the original. */
export function sentencesOf(messages: Message[]): Sentence[] {
  const out: Sentence[] = [];
  let order = 0;
  for (const m of messages) {
    const t = m.text;
    let from = 0;
    const push = (to: number) => {
      let s = from;
      let e = to;
      while (s < e && /\s/.test(t[s])) s += 1;
      while (e > s && /\s/.test(t[e - 1])) e -= 1;
      if (e > s) {
        order += 1;
        out.push({
          messageId: m.id,
          start: m.source.start + s,
          end: m.source.start + e,
          text: t.slice(s, e),
          role: m.role,
          timestamp: m.timestamp,
          order,
        });
      }
      from = to;
    };
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === "\n") {
        push(i);
      } else if (c === "." || c === "!" || c === "?") {
        // end of sentence if followed by whitespace/end, not a decimal and not an abbreviation
        const next = t[i + 1];
        if (next === undefined || /\s/.test(next)) {
          // swallow runs like "?!" or "..."
          let j = i;
          while (t[j + 1] === "." || t[j + 1] === "!" || t[j + 1] === "?") j += 1;
          const head = t.slice(Math.max(0, i - 8), i + 1);
          if (c === "." && ABBREV.test(head)) continue;
          i = j;
          push(i + 1);
        }
      }
    }
    push(t.length);
  }
  return out;
}

// a comma or semicolon, or "and" where a new statement starts ("… and shows the menu")
const CLAUSE_BREAK = /[,;]\s+(?:(?:and|also)\s+)?|\s+and\s+(?=(?:also\s+)?(?:shows?|allows?|lets?|has|have|should|must|looks?|can|we|i|it)\b)/gi;

/** Offsets of the clauses inside one sentence. */
export function clausesOf(text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let from = 0;
  for (const m of text.matchAll(CLAUSE_BREAK)) {
    if (m.index > from) out.push({ start: from, end: m.index });
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push({ start: from, end: text.length });
  return out;
}

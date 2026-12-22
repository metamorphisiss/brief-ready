import type { CountHit } from "../types";
import { WORD_NUMBERS, parseNum } from "./numbers";

const UNITS =
  "pages?|screens?|products?|items?|sections?|languages?|users?|roles?|revisions?|rounds?|variants?|categories|category|photos?|images?|videos?|blogs?|posts?|articles?|forms?|menus?|locations?|branches|branch|members?|services?|projects?|testimonials?|templates?|emails?|plans?|tiers?";
const NUMBER_WORDS = Object.keys(WORD_NUMBERS).filter((w) => w !== "a" && w !== "an").join("|");
const QUAL = "(up to|upto|max(?:imum)?|at most|at least|minimum|min|around|about|approx(?:imately)?|roughly|over|more than)";

function unitOf(u: string): string {
  const t = u.toLowerCase();
  if (t === "categories") return "category";
  if (t === "branches") return "branch";
  return t.replace(/s$/, "");
}
function qual(q: string | undefined): CountHit["qualifier"] {
  if (!q) return undefined;
  const t = q.toLowerCase();
  if (/(up to|upto|max|at most)/.test(t)) return "up_to";
  if (/(at least|min|over|more than)/.test(t)) return "at_least";
  return "around";
}

export function findCounts(text: string): CountHit[] {
  const out: CountHit[] = [];
  const re = new RegExp(
    `(?:${QUAL}\\s+)?(?<![\\p{L}\\p{N}.,₹$€£])(\\d{1,4}|${NUMBER_WORDS})(?:\\s*(?:-|–|to)\\s*(\\d{1,4}))?[ -](?:[a-z]+\\s+){0,2}?(${UNITS})\\b`,
    "giu",
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[2].toLowerCase();
    const n = /^\d+$/.test(raw) ? parseNum(raw) : WORD_NUMBERS[raw];
    if (n === undefined) continue;
    // a number directly followed by a currency suffix is an amount, not a count
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 8);
    if (/^\s*(k|lakh|rs|inr)\b/i.test(after)) continue;
    const hi = m[3] ? parseNum(m[3]) : undefined;
    out.push({
      n: hi ? Math.max(n, hi) : n,
      unit: unitOf(m[4]),
      qualifier: qual(m[1]) ?? (hi ? "around" : undefined),
      text: m[0],
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  // "single page", "one-pager", "one pager"
  const single = /\b(single[- ]page|one[- ]pager|1[- ]pager|one[- ]page)\b/gi;
  while ((m = single.exec(text))) {
    out.push({ n: 1, unit: "page", text: m[0], start: m.index, end: m.index + m[0].length });
  }
  out.sort((a, b) => a.start - b.start || b.end - a.end);
  const res: CountHit[] = [];
  for (const h of out) {
    const last = res[res.length - 1];
    if (last && h.start < last.end) continue;
    res.push(h);
  }
  return res;
}

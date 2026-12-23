import type { AmountHit } from "../types";
import { parseNum } from "./numbers";

const SUFFIX: Record<string, number> = {
  k: 1_000, thousand: 1_000, hazaar: 1_000, hazar: 1_000, l: 100_000, lac: 100_000, lacs: 100_000, lakh: 100_000, lakhs: 100_000,
  cr: 10_000_000, crore: 10_000_000, crores: 10_000_000, m: 1_000_000, mn: 1_000_000, million: 1_000_000,
};

const CUR_PREFIX = "(?:₹|rs\\.?|inr|\\$|usd|us\\$|€|eur|£|gbp)";
const NUM = "\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?";
const SUF = "(?:k|thousand|hazaa?r|lakhs?|lacs?|l|crores?|cr|million|mn|m)";
const CUR_SUFFIX = "(?:rs\\.?|inr|rupees|usd|dollars|bucks|eur|euros|gbp|pounds)";
const QUAL = "(?:around|about|approx(?:imately)?|roughly|~|up to|upto|max(?:imum)?|at most|under|below|at least|minimum|min|over|above|more than)";

function currencyOf(tok: string): AmountHit["currency"] {
  const t = tok.toLowerCase();
  if (t.includes("$") || t.startsWith("us") || t === "dollars" || t === "bucks") return "USD";
  if (t.includes("€") || t.startsWith("eur")) return "EUR";
  if (t.includes("£") || t.startsWith("gbp") || t === "pounds") return "GBP";
  return "INR";
}

function qualifierOf(q: string | undefined): AmountHit["qualifier"] {
  if (!q) return undefined;
  const t = q.toLowerCase();
  if (/(up to|upto|max|at most|under|below)/.test(t)) return "up_to";
  if (/(at least|minimum|^min|over|above|more than)/.test(t)) return "at_least";
  return "around";
}

function scaled(numText: string, suffix?: string): number {
  const base = parseNum(numText);
  const mult = suffix ? (SUFFIX[suffix.toLowerCase()] ?? 1) : 1;
  return Math.round(base * mult);
}

interface Raw extends AmountHit {}

const RANGE_SEP = "\\s*(?:-|–|—|to|and)\\s*";

export function findAmounts(text: string): AmountHit[] {
  const out: Raw[] = [];

  const push = (h: Raw) => out.push(h);

  // 1) currency prefix, optional range: ₹40,000 - 50,000 / ₹40k-50k / $500
  const pre = new RegExp(
    `(?:(${QUAL})\\s*)?(${CUR_PREFIX})\\s*(${NUM})\\s*(${SUF})?(?:${RANGE_SEP}(?:${CUR_PREFIX}\\s*)?(${NUM})\\s*(${SUF})?)?(?![\\p{L}\\p{N}])`,
    "giu",
  );
  let m: RegExpExecArray | null;
  while ((m = pre.exec(text))) {
    const cur = currencyOf(m[2]);
    const s1 = m[4];
    const s2 = m[6];
    const a = scaled(m[3], s1 ?? s2);
    const b = m[5] ? scaled(m[5], s2 ?? s1) : a;
    push({ min: Math.min(a, b), max: Math.max(a, b), currency: cur, qualifier: qualifierOf(m[1]), text: m[0], start: m.index, end: m.index + m[0].length });
  }

  // 2) number + suffix or currency word: 50k, 2 lakh, 40-50k, 40000 rupees, 500 dollars
  const post = new RegExp(
    `(?:(${QUAL})\\s*)?(?<![\\p{L}\\p{N}.,₹$€£])(${NUM})\\s*(?:(${SUF})|(${CUR_SUFFIX}))(?![\\p{L}\\p{N}])|(?:(${QUAL})\\s*)?(?<![\\p{L}\\p{N}.,₹$€£])(${NUM})${RANGE_SEP}(${NUM})\\s*(${SUF})(?![\\p{L}\\p{N}])`,
    "giu",
  );
  while ((m = post.exec(text))) {
    if (m[2] !== undefined) {
      const suffix = m[3];
      const word = m[4];
      // A bare "5 m" or "2 l" with no currency context is not money (metres, litres).
      if (suffix && /^(m|mn|l)$/i.test(suffix) && !/budget|cost|price|pay|spend|rs|inr|₹/i.test(text.slice(Math.max(0, m.index - 30), m.index))) continue;
      const v = scaled(m[2], suffix);
      push({ min: v, max: v, currency: currencyOf(word ?? "inr"), qualifier: qualifierOf(m[1]), text: m[0], start: m.index, end: m.index + m[0].length });
    } else {
      const a = scaled(m[6], m[8]);
      const b = scaled(m[7], m[8]);
      push({ min: Math.min(a, b), max: Math.max(a, b), currency: "INR", qualifier: qualifierOf(m[5]), text: m[0], start: m.index, end: m.index + m[0].length });
    }
  }

  // 3) "budget is 50000" with no symbol
  const bare = new RegExp(`\\b(?:budget|price|cost|quote|pay|spend)(?:\\s+(?:is|of|:|around|about|approx(?:imately)?|up to|max(?:imum)?))*\\s*(?:(${QUAL})\\s*)?(${NUM})(?![\\p{L}\\p{N}%])`, "giu");
  while ((m = bare.exec(text))) {
    const v = parseNum(m[2]);
    if (v < 100) continue;
    const numStart = m.index + m[0].length - m[2].length;
    push({ min: v, max: v, currency: "INR", qualifier: qualifierOf(m[1]), text: m[2], start: numStart, end: numStart + m[2].length });
  }

  out.sort((a, b) => a.start - b.start || b.end - a.end);
  const res: AmountHit[] = [];
  for (const h of out) {
    const last = res[res.length - 1];
    if (last && h.start < last.end) continue;
    res.push(h);
  }
  return res;
}

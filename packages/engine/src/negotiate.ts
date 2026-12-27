import { findAmounts } from "./rules/amounts";
import type { Quote, QuoteSettings } from "./money";

/* When the client wants it cheaper. Plain arithmetic, no AI: the AI reads and writes, it never sets a price. */

/** The quote the client has, with the rates it was worked out with. */
export interface PricedDeal {
  quote: Quote;
  settings: QuoteSettings;
  rounds: number;
}

/** The most the user would take off. Private: it is never put in a message or sent to an AI. */
export interface Room {
  kind: "percent" | "amount";
  value: number;
}

export interface Cut {
  /** Line id, or "extras" for rounds beyond the included ones, or "rush". */
  id: string;
  label: string;
  /** How many of it can go: pages one by one, everything else once. */
  max: number;
  /** What the client saves for each one, tax included. */
  saves: number;
}

/** How many of each cut to make, by cut id. */
export type CutPicks = Record<string, number>;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Adds the parts up again after something was taken out. The discount keeps its share of the price. */
function retotal(d: PricedDeal, parts: { lines: Quote["lines"]; rush: boolean; rounds: number; discount?: number }): PricedDeal {
  const { quote: q, settings: s } = d;
  const before = q.subtotal + q.rush + q.extras;
  const subtotal = sum(parts.lines.map((l) => l.amount));
  const rush = parts.rush && q.subtotal > 0 ? Math.round((subtotal * q.rush) / q.subtotal) : 0;
  const extras = Math.max(0, parts.rounds - s.includedRevisions) * s.revisionFee;
  const full = subtotal + rush + extras;
  const discount = parts.discount ?? (before > 0 ? Math.round((full * (q.discount ?? 0)) / before) : 0);
  const taxable = full - discount;
  const tax = Math.round((taxable * s.taxPct) / 100);
  return { settings: s, rounds: parts.rounds, quote: { ...q, lines: parts.lines, subtotal, rush, extras, discount: discount || undefined, taxable, tax, total: taxable + tax } };
}

const pagesOf = (q: Quote) => {
  const line = q.lines.find((l) => l.id === "pages");
  return line ? parseInt(line.working, 10) || 0 : 0;
};

export function applyCuts(d: PricedDeal, picks: CutPicks): PricedDeal {
  const { quote: q, settings: s } = d;
  const pages = pagesOf(q);
  const lines = q.lines.flatMap((l) => {
    const n = picks[l.id] ?? 0;
    if (n <= 0) return [l];
    if (l.id !== "pages") return [];
    const left = Math.max(0, pages - n);
    return left ? [{ ...l, label: `${left} ${left === 1 ? "page" : "pages"}`, working: `${left} × ${s.pageRate}`, amount: Math.round(left * s.pageRate) }] : [];
  });
  return retotal(d, { lines, rush: !picks.rush, rounds: picks.extras ? Math.min(d.rounds, s.includedRevisions) : d.rounds });
}

/** Everything that could be left out to bring the price down. What the site must do stays in. */
export function cutChoices(d: PricedDeal): Cut[] {
  const { quote: q } = d;
  const saves = (id: string) => q.total - applyCuts(d, { [id]: 1 }).quote.total;
  const out: Cut[] = [];
  for (const l of q.lines) {
    if (l.id === "features.core") continue;
    if (l.id === "pages") {
      const max = pagesOf(q) - 1;
      if (max > 0) out.push({ id: l.id, label: "Fewer pages", max, saves: saves(l.id) });
    } else out.push({ id: l.id, label: l.label, max: 1, saves: saves(l.id) });
  }
  if (q.extras) out.push({ id: "extras", label: "Extra rounds of changes", max: 1, saves: saves("extras") });
  if (q.rush) out.push({ id: "rush", label: "The rush fee, by moving the date", max: 1, saves: saves("rush") });
  return out.filter((c) => c.saves > 0);
}

/** With no price from the client, look for cuts worth about this much of the total. */
const USUAL_ASK = 0.1;
/** Above this many choices, trying every mix gets slow; the smallest ones matter least. */
const MAX_CHOICES = 10;

/**
 * The fewest cuts that reach the client's price, and among those the one that overshoots least.
 * `prefer` holds what the client said they can live without: it goes first. Null when no mix of cuts gets there.
 */
export function suggestCuts(d: PricedDeal, target?: number, prefer: string[] = []): CutPicks | null {
  const total = d.quote.total;
  const goal = target ?? Math.round(total * (1 - USUAL_ASK));
  if (goal >= total) return null;
  const choices = cutChoices(d).sort((a, b) => Number(prefer.includes(b.id)) - Number(prefer.includes(a.id)) || b.saves - a.saves).slice(0, MAX_CHOICES);
  let best: { picks: CutPicks; missing: number; count: number; total: number } | null = null;
  const visit = (i: number, picks: CutPicks) => {
    if (i < choices.length) {
      for (let n = 0; n <= choices[i].max; n++) visit(i + 1, n ? { ...picks, [choices[i].id]: n } : picks);
      return;
    }
    const next = applyCuts(d, picks).quote;
    if (next.total > goal || !next.lines.length) return;
    const count = sum(Object.values(picks));
    const missing = prefer.filter((id) => choices.some((c) => c.id === id) && !picks[id]).length;
    if (!best || missing < best.missing || (missing === best.missing && (count < best.count || (count === best.count && next.total > best.total)))) best = { picks, missing, count, total: next.total };
  };
  visit(0, {});
  return (best as { picks: CutPicks } | null)?.picks ?? null;
}

/** The total for this work with no discount at all. */
export function fullTotal(d: PricedDeal): number {
  const full = d.quote.subtotal + d.quote.rush + d.quote.extras;
  return full + Math.round((full * d.settings.taxPct) / 100);
}

/** The least the user would take for this work, or null while they have not said. Counted from the full price, so asking twice does not lower it. */
export function lowestPrice(d: PricedDeal, room?: Room): number | null {
  if (!room || !(room.value > 0)) return null;
  const full = fullTotal(d);
  const off = room.kind === "percent" ? (full * Math.min(100, room.value)) / 100 : room.value;
  return Math.max(0, Math.ceil(full - off));
}

/** The same work for `total`, with the difference shown as a discount. */
export function applyDiscount(d: PricedDeal, total: number): PricedDeal {
  const { quote: q, settings: s } = d;
  const full = q.subtotal + q.rush + q.extras;
  const taxable = Math.min(full, Math.max(0, Math.round((total * 100) / (100 + s.taxPct))));
  const next = retotal(d, { lines: q.lines, rush: q.rush > 0, rounds: d.rounds, discount: full - taxable });
  // rounding the tax can leave it a rupee out; the client must see exactly the price that was offered
  if (total <= fullTotal(d)) {
    next.quote.tax += total - next.quote.total;
    next.quote.total = total;
  }
  return next;
}

/** The discount to open with: their price when you can take it, your lowest when you cannot, or half your room when they named none. */
export function suggestDiscount(d: PricedDeal, room: Room | undefined, target?: number): number | null {
  const low = lowestPrice(d, room);
  const now = d.quote.total;
  if (low === null || low >= now) return null;
  if (target !== undefined && target < now) return Math.max(low, target);
  const half = (now + low) / 2;
  const tidy = Math.ceil(half / 100) * 100;
  return tidy < now ? tidy : Math.ceil(half);
}

/* ---------------- reading the client's price ---------------- */

/** Amounts in a message, bare numbers such as "12000 mein kar do" too. Not "10%", "5 pages" or a phone number. */
export function pricesIn(text: string): number[] {
  const found = findAmounts(text);
  let rest = text;
  for (const h of found) rest = rest.slice(0, h.start) + " ".repeat(h.end - h.start) + rest.slice(h.end);
  const bare = [...rest.matchAll(/(?<![\d.,+-])(\d{1,3}(?:,\d{2,3})+|\d{3,7})(?![\d%-]|[.,]\d|\s*(?:%|percent|pages?|days?|din)\b)/gi)].map((m) => Number(m[1].replace(/,/g, "")));
  return [...found.map((h) => h.min), ...bare];
}

/** The price the client is asking for: the lowest one they named, if it is below yours. */
export function askedPrice(text: string, total: number): number | undefined {
  // a tenth of the price is more likely a number about something else
  const below = pricesIn(text).filter((n) => n < total && n >= total / 10);
  return below.length ? Math.min(...below) : undefined;
}

const PUSHBACK = [
  /\b(?:thod[ai]|kuch|aur|price|rate|budget|paise?)\b.{0,25}\bkam\b/i,
  /\bkam\s+(?:kar|karo|kardo|kijiye|ho)/i,
  /\b(?:mehe?nga|mahanga|zyada\s+(?:hai|ho|lag))/i,
  /\b(?:discount|too\s+(?:costly|expensive|much|high)|expensive|costly|cheaper|best\s+price|last\s+price|final\s+price|negotia\w+)\b/i,
  /\b(?:reduce|lower|bring\s+down|come\s+down|cut)\b.{0,25}\b(?:price|cost|quote|rate|amount|it|bit|little)\b/i,
  /\b(?:over|out\s+of|beyond|above)\s+(?:my|our|the)?\s*budget\b|\bbudget\b.{0,20}\b(?:tight|kam|limited|low)\b/i,
];
/** A hint that the client is asking for less. It only points to the helper; it decides nothing. */
export const looksLikePushback = (text: string) => PUSHBACK.some((re) => re.test(text));

const HINGLISH = /\b(?:hai|hain|karo|kar|kardo|karna|nahi|nahin|thoda|thodi|bhai|bhaiya|mein|aur|kya|toh|bhi|chahiye|kam|acha|accha|theek|ji|yaar|paise|kitna|ho\s+jayega)\b/gi;
export const looksHinglish = (text: string) => new Set((text.match(HINGLISH) ?? []).map((w) => w.toLowerCase())).size >= 2;

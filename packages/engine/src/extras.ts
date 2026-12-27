import type { QuoteSettings } from "./money";
import { findCounts } from "./rules/counts";
import { nodesFor, type Evaluation } from "./tree";
import type { ProjectType } from "./tree/data";

/* Work asked for after the quote was accepted. Plain arithmetic and comparisons, no AI. */

/** Priced per page or per round of changes; everything else by the hours of a known feature. */
export const PAGE = "page";
export const ROUND = "round";

export interface PriceChoice {
  id: string;
  label: string;
}

/** Everything the rates in a quote can price. */
export function priceChoices(type: ProjectType): PriceChoice[] {
  return [
    { id: PAGE, label: "Extra page" },
    { id: ROUND, label: "Extra round of changes" },
    ...nodesFor(type).filter((n) => n.component === 2 && (n.hours ?? 0) > 0 && !n.aggregate).map((n) => ({ id: n.id, label: n.label })),
  ];
}

export interface ExtraPrice {
  amount: number;
  /** The working, e.g. "4 h × 700". */
  working: string;
}

/** The price at the rates the client already accepted, tax included. Null when those rates cannot price it. */
export function priceExtra(s: QuoteSettings, type: ProjectType, id: string | undefined, qty = 1): ExtraPrice | null {
  const hours = id === PAGE || id === ROUND ? 0 : (nodesFor(type).find((n) => n.id === id)?.hours ?? 0);
  const [n, rate, working] = id === PAGE ? [qty, s.pageRate, `${qty} × ${s.pageRate}`] : id === ROUND ? [qty, s.revisionFee, `${qty} × ${s.revisionFee}`] : [hours, s.hourlyRate, `${hours} h × ${s.hourlyRate}`];
  const net = Math.round(n * rate);
  if (!(net > 0)) return null;
  return { amount: net + Math.round((net * s.taxPct) / 100), working: s.taxPct ? `${working}, plus ${s.taxPct}% tax` : working };
}

export type Verdict = "included" | "new" | "not_sure";

export interface AgreedItem {
  id: string;
  label: string;
  /** The client's own words for it, when there are any. */
  said?: string;
}

/** What the client accepted, as far as it can be compared with. */
export interface Deal {
  items: AgreedItem[];
  /** Taken out to lower the price, or turned down. */
  leftOut: { id: string; label: string }[];
  pages: number;
  rounds: number;
  /** Rounds ticked off on the to-do list. */
  roundsDone: number;
}

export interface ExtraAsk {
  what: string;
  /** The client's words, exactly as they wrote them. */
  quote: string;
  verdict: Verdict;
  /** The part of the deal it was compared with. */
  agreedId?: string;
  /** What to price it as, see `priceChoices`. */
  priceId?: string;
  qty: number;
  why?: string;
}

const MORE = /\b(?:more|extra|another|additional|zyada)\b/i;
/** "aur" is both "more" and "and": "aur 2 pages bana do", "aur 7 pages chahiye ab". */
const AUR = /\baur\b/i;
const hitOf = (quote: string, unit: string[]) => findCounts(quote).find((c) => unit.includes(c.unit));
/** The words right around a count, so "more" elsewhere in the sentence does not change it. */
const around = (quote: string, c: { start: number; end: number }) => quote.slice(Math.max(0, c.start - 12), c.end + 8);

/** Numbers are compared here, not by the AI: it never sees them. */
export function settleAsk(ask: ExtraAsk, d: Deal): ExtraAsk {
  if (ask.priceId === PAGE) {
    const hit = hitOf(ask.quote, ["page", "screen"]);
    if (!hit) return ask;
    const n = hit.n;
    const near = around(ask.quote, hit);
    const deal = d.pages > 0 ? { agreedId: "pages", why: `You agreed ${d.pages} ${d.pages === 1 ? "page" : "pages"}.` } : {};
    if (MORE.test(near)) return { ...ask, ...deal, qty: n, verdict: "new" };
    // a number above the deal is the new total; below it, that many more
    if (AUR.test(near) && n <= d.pages) return { ...ask, ...deal, qty: n, verdict: n < d.pages ? "new" : "not_sure" };
    if (d.pages > 0 && n > d.pages) return { ...ask, qty: n - d.pages, verdict: "new", agreedId: "pages", why: `They now say ${n} pages. You agreed ${d.pages}.` };
    if (d.pages > 0) return { ...ask, ...deal, verdict: "included" };
    return ask;
  }
  if (ask.priceId === ROUND) {
    const qty = hitOf(ask.quote, ["round", "revision"])?.n ?? 1;
    const left = d.rounds - d.roundsDone;
    const why = `You agreed ${d.rounds} ${d.rounds === 1 ? "round" : "rounds"} of changes, and ${d.roundsDone} ${d.roundsDone === 1 ? "is" : "are"} ticked off on the to-do list.`;
    return { ...ask, qty, agreedId: "rounds", why, verdict: left <= 0 ? "new" : "not_sure" };
  }
  const out = d.leftOut.find((x) => x.id === ask.priceId);
  if (out) return { ...ask, verdict: "new", agreedId: undefined, why: "This was left out of the deal." };
  // "another form" when forms are in the deal: only you know if it is the same one
  if (ask.verdict === "new" && ask.priceId && d.items.some((x) => x.id === ask.priceId)) {
    return { ...ask, verdict: "not_sure", agreedId: ask.priceId, why: "Something like this is already in the deal." };
  }
  return ask;
}

/** Work the rules can see was not there when the quote was accepted. Works with the AI off, and misses unusual wording. */
export function noticeExtras(before: Evaluation, after: Evaluation, d: Deal, type: ProjectType): ExtraAsk[] {
  const out: ExtraAsk[] = [];
  const known = new Set([...d.items.map((x) => x.id)]);
  for (const c of priceChoices(type)) {
    const now = after.byId[c.id];
    if (!now || now.state !== "confirmed" || !now.evidence || before.byId[c.id]?.state === "confirmed" || known.has(c.id)) continue;
    out.push(settleAsk({ what: c.label, quote: now.evidence.quote, verdict: "new", priceId: c.id, qty: 1 }, d));
  }
  const pages = after.byId["pages.count"];
  if (pages?.evidence && pages.value !== before.byId["pages.count"]?.value) {
    const ask = settleAsk({ what: "More pages", quote: pages.evidence.quote, verdict: "not_sure", priceId: PAGE, qty: 1 }, d);
    if (ask.verdict === "new") out.push(ask);
  }
  return out;
}

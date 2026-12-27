import { applyCuts, applyDiscount, clean, type CutPicks, type PricedDeal, type ReplyLanguage } from "@/lib/engine";
import { iso } from "@/lib/earnings";
import type { LockedQuote, Project, StoredPaste } from "@/lib/projects";

export const COUNT_WORDS: Record<ReplyLanguage, string[]> = {
  english: ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
  hinglish: ["", "ek", "do", "teen", "chaar", "paanch", "chhe", "saat", "aath", "nau", "dus"],
};

/** What the picked cuts are called in a message. In words: a digit in a reply is refused, because it could be a price. */
export function cutNames(d: PricedDeal, picks: CutPicks, language: ReplyLanguage): string[] {
  const out = d.quote.lines.flatMap((l) => {
    const n = picks[l.id] ?? 0;
    if (!n) return [];
    return [l.id === "pages" ? `${COUNT_WORDS[language][n] ?? (language === "hinglish" ? "kuch" : "some")} ${n === 1 ? "page" : "pages"}` : l.label];
  });
  return picks.extras ? [...out, language === "hinglish" ? "extra rounds of changes" : "the extra rounds of changes"] : out;
}

/** The quote after the cuts. It remembers what went, so the rest of the app does not treat it as agreed. */
export function cutOffer(locked: LockedQuote, picks: CutPicks, deliverBy?: string): LockedQuote {
  const next = applyCuts(locked, picks);
  const gone = locked.quote.lines.filter((l) => picks[l.id]).map((l) => ({ id: l.id, label: l.id === "pages" ? "Some pages" : l.label }));
  if (picks.extras) gone.push({ id: "extras", label: "Extra rounds of changes" });
  if (picks.rush) gone.push({ id: "rush", label: "Rush fee" });
  const before = (locked.cut ?? []).filter((c) => !gone.some((g) => g.id === c.id));
  return { ...locked, ...next, cut: [...before, ...gone], ...(picks.rush && deliverBy ? { deliverBy } : {}) };
}

export const discountOffer = (locked: LockedQuote, total: number): LockedQuote => ({ ...locked, ...applyDiscount(locked, total) });

/** The first day that no longer counts as a rush. */
export function firstCalmDay(thresholdDays: number, today: Date): string {
  return iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + thresholdDays));
}

/** The client's side of one paste, without your own lines. */
export function clientTextOf(p: Project, paste: StoredPaste): string {
  const { messages } = clean(paste.text, { sourceType: paste.sourceType, roles: p.roles, restore: paste.restore });
  return messages.filter((m) => m.role !== "me").map((m) => m.text).join("\n").trim();
}

/** What the client wrote since the quote went out, without your own lines. Empty when they have not answered. */
export function replySince(p: Project): string {
  const last = p.pastes.at(-1);
  if (!last || !p.quote?.sentAt || last.at < p.quote.sentAt) return "";
  return clientTextOf(p, last);
}

import {
  analyseMany, noticeExtras, PAGE, ROUND, type AgreedItem, type Analysis, type Deal, type Evaluation, type ExtraAsk, type QuoteSettings, type ReplyLanguage,
} from "@/lib/engine";
import { clientTextOf, COUNT_WORDS } from "@/lib/negotiate";
import type { Extra, Project } from "@/lib/projects";

const isDay = (d?: string): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** What the client had asked for when they accepted, by the rules alone. Null while no quote is accepted. */
export function readingAtAcceptance(p: Project): Evaluation | null {
  const at = p.quote?.acceptedAt;
  if (!at || p.quote?.acceptedTotal === undefined) return null;
  const pastes = p.pastes.filter((x) => x.at <= at);
  if (!pastes.length) return null;
  return analyseMany(
    pastes.map((x) => ({ text: x.text, sourceType: x.sourceType, restore: x.restore })),
    { roles: p.roles, projectType: p.projectType, now: new Date(p.pastes[0].at) },
  ).evaluation;
}

const roundsIn = (xs: Extra[]) => xs.filter((x) => x.priceId === ROUND && settled(x)).reduce((t, x) => t + (x.qty ?? 1), 0);
/** Part of the project now: the client agreed to pay, or you did it free. */
export const settled = (x: Extra) => x.status === "agreed" || x.status === "free";

/** The deal as it stands: the accepted quote, plus the extras settled since. */
export function dealOf(p: Project, before: Evaluation, settings: QuoteSettings): Deal {
  const locked = p.quote?.locked;
  const said = (id: string) => before.byId[id]?.evidence?.quote.slice(0, 200);
  const cut = locked?.cut ?? [];
  // quotes accepted before prices were kept have no lines of their own
  const lines = locked?.quote.lines ?? before.nodes.filter((n) => n.component === 2 && n.state === "confirmed").map((n) => ({ id: n.id, label: n.label }));
  const pages = parseInt(locked?.quote.lines.find((l) => l.id === "pages")?.working ?? before.byId["pages.count"]?.value ?? "", 10) || 0;
  const extras = (p.extras ?? []).filter(settled);
  const rounds = (locked?.rounds ?? settings.includedRevisions) + roundsIn(extras);
  const items: AgreedItem[] = lines.map((l) => ({ id: l.id, label: l.label, said: said(l.id === "pages" ? "pages.list" : l.id) }));
  if (!items.some((x) => x.id === "pages") && said("pages.list")) items.push({ id: "pages", label: "Pages", said: said("pages.list") });
  // confirmed but never priced, such as who writes the text: agreed all the same
  for (const n of before.nodes) {
    if (n.state !== "confirmed" || !n.evidence || n.component === 1 || items.some((x) => x.id === n.id) || cut.some((c) => c.id === n.id)) continue;
    if (["deadline.date", "budget.amount", "payment.terms", "revisions.rounds", "signoff.approver"].includes(n.id)) continue;
    items.push({ id: n.id, label: n.label, said: said(n.id) });
  }
  items.push({ id: "rounds", label: `${rounds} rounds of changes` });
  for (const x of extras) items.push({ id: `extra:${x.id}`, label: x.label, said: x.quote });
  return {
    items,
    leftOut: [...cut.filter((c) => !["pages", "extras", "rush"].includes(c.id)), ...before.nodes.filter((n) => n.state === "ruled_out" && n.component === 2).map((n) => ({ id: n.id, label: n.label }))],
    pages: pages + extras.filter((x) => x.priceId === PAGE).reduce((t, x) => t + (x.qty ?? 1), 0),
    rounds,
    roundsDone: Object.entries(p.todo?.ticks ?? {}).filter(([k, on]) => on && k.startsWith("round:")).length,
  };
}

/** What the client wrote since they accepted, or since you last saved an answer about extra work. */
export function newMessages(p: Project): string {
  const from = [p.quote?.acceptedAt ?? "", p.extrasSeenAt ?? ""].sort().at(-1)!;
  return p.pastes.filter((x) => x.at > from).map((x) => clientTextOf(p, x)).filter(Boolean).join("\n");
}

/** Extra work the rules can see in the new messages. A hint while the AI has not been asked. */
export function noticed(p: Project, a: Analysis, before: Evaluation, settings: QuoteSettings): ExtraAsk[] {
  const text = newMessages(p);
  if (!text) return [];
  const known = new Set((p.extras ?? []).map((x) => x.priceId));
  return noticeExtras(before, a.evaluation, dealOf(p, before, settings), p.projectType).filter((x) => text.includes(x.quote) && !(x.priceId !== PAGE && known.has(x.priceId)));
}

/** The delivery date as it stands: moved by the latest extra, or to drop the rush fee, or else the one the client gave. */
export function deliveryDate(p: Project, a: Analysis): string | undefined {
  const moved = (p.extras ?? []).filter((x) => x.status === "agreed" && isDay(x.newDate)).map((x) => x.newDate!).sort().at(-1);
  if (moved) return moved;
  if (p.quote?.acceptedTotal !== undefined && isDay(p.quote.locked?.deliverBy)) return p.quote.locked!.deliverBy;
  const said = a.evaluation.byId["deadline.date"];
  return said?.state === "confirmed" && isDay(said.value) ? said.value : undefined;
}

const total = (xs: Extra[], status: Extra["status"]) => xs.filter((x) => x.status === status).reduce((t, x) => t + x.amount, 0);
/** Money the client agreed to pay on top of the quote. */
export const agreedExtras = (p: Project) => total(p.extras ?? [], "agreed");
/** What the work you did free would have cost. */
export const freeExtras = (p: Project) => total(p.extras ?? [], "free");

/** Points the client raised that are not in the deal, or are listed as an extra of their own. */
export const notInDeal = (p: Project) => new Set((p.extras ?? []).filter((x) => x.status !== "included" && x.priceId && x.priceId !== PAGE && x.priceId !== ROUND).map((x) => x.priceId!));

/** What to call it in a message. Counts are in words: a digit in a reply is refused, because it could be a price. */
export function extraName(x: { label: string; priceId?: string; qty?: number }, language: ReplyLanguage): string {
  const n = x.qty ?? 1;
  const word = COUNT_WORDS[language][n] ?? (language === "hinglish" ? "kuch" : "some");
  if (x.priceId === PAGE) return `${word} extra ${n === 1 ? "page" : "pages"}`;
  if (x.priceId === ROUND) return `${word} extra ${n === 1 ? "round" : "rounds"} of changes`;
  return x.label;
}

/** What to call it in the app. */
export function extraLabel(x: { what: string; priceId?: string; qty: number }): string {
  if (x.priceId === PAGE) return `${x.qty} extra ${x.qty === 1 ? "page" : "pages"}`;
  if (x.priceId === ROUND) return `${x.qty} extra ${x.qty === 1 ? "round" : "rounds"} of changes`;
  return x.what.trim();
}

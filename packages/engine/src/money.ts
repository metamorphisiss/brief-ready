import { chargedElsewhere, featureLabel } from "./featureLabel";
import { findCounts } from "./rules/counts";
import { nodesFor, type Evaluation, type NodeResult } from "./tree";
import { PAGES } from "./tree/words/pages";

/* Quote, payment plan and earnings. Plain arithmetic, no AI. Every number is shown with its working. */

export interface QuoteSettings {
  /** Price per confirmed page. */
  pageRate: number;
  /** Price per hour of feature work. */
  hourlyRate: number;
  /** Price per revision round beyond the included ones. */
  revisionFee: number;
  includedRevisions: number;
  /** 0.25 = a quarter on top when the deadline is tight. */
  rushFactor: number;
  rushThresholdDays: number;
  taxPct: number;
  /** Share paid up front, 0 to 100. */
  depositPct: number;
}

/** ASSUMPTIONS: sensible starting numbers. Editable in the app; nothing here is advice on what to charge. */
export const DEFAULT_QUOTE_SETTINGS: QuoteSettings = {
  pageRate: 2500,
  hourlyRate: 700,
  revisionFee: 1500,
  includedRevisions: 2,
  rushFactor: 0.25,
  rushThresholdDays: 7,
  taxPct: 0,
  depositPct: 50,
};

export interface QuoteInput {
  settings: QuoteSettings;
  /** Pages to price. Defaults to the pages the client named. */
  pages?: number;
  /** Rounds of changes the client expects. Defaults to the included number. */
  revisionRounds?: number;
  /** Days from today to the confirmed deadline, when there is one. */
  daysToDeadline?: number;
  /** Hours the user changed per node id. */
  hoursOverride?: Record<string, number>;
}

export interface QuoteLine {
  id: string;
  label: string;
  /** The working, e.g. "4 h × 700". */
  working: string;
  amount: number;
}

export type RiskLevel = "low" | "medium" | "high";

export interface Quote {
  lines: QuoteLine[];
  subtotal: number;
  rush: number;
  extras: number;
  /** Taken off after negotiating, before tax. */
  discount?: number;
  taxable: number;
  tax: number;
  total: number;
  /** Mentioned by the client but not specific enough to price. */
  notIncluded: { id: string; label: string; why: string }[];
  risk: { level: RiskLevel; settled: number; total: number; blockers: string[] };
}

const round = (n: number) => Math.round(n);

/** Low: 7 or 8 of 8 settled. Medium: 5 or 6. High: 4 or fewer. */
export function riskLevel(settled: number): RiskLevel {
  return settled >= 7 ? "low" : settled >= 5 ? "medium" : "high";
}

const pageKey = (s: string) => s.toLowerCase().replace(/\s+us$/, "").replace(/\s*page$/, "").replace(/s$/, "").trim();
const PAGE_NAMES = new Set(["home", ...PAGES.words].map(pageKey));
const LIST_LEAD = /^.*?\bpages?\s*(?::|-|–|are\b|like\b|such as\b|should be\b|will be\b|called\b)\s*/i;
const ASK_LEAD = /^.*\b(?:need|needs|want|wants|have|having|with|including|includes?|like|add)\s+/i;
const NOT_A_NAME = /^(?:|etc\.?|more|others?|one|each|every|this|that|new|single|separate|web|per|same|first|main|\d+)$/i;

const TURNED_DOWN = /\b(?:no|not|without|skip|dont|won't|don['’]t|doesn['’]t)\b/i;
/** "the home page of apple.com", "our Facebook page": someone else's page. */
const ELSEWHERE = /\bpage of\b|\b(?:facebook|instagram|insta|linkedin|google|youtube)\b/i;
const pageName = (s: string) => pageKey(s.replace(ASK_LEAD, "").replace(/[.!?]+\s*$/, "").replace(/^\s*(?:(?:also|just|an?|the|our)\s+)+/i, "").trim());

/** The pages named in one thing the client said. Only clear names count: "a contact form" is not a page. */
function pagesIn(quote: string): string[] {
  const isList = LIST_LEAD.test(quote);
  const parts = quote
    .replace(LIST_LEAD, "")
    .replace(/\bterms\s*(?:and|&)\s*conditions\b/gi, "terms")
    .split(/[,;/&+\n]|\band\b/i)
    .filter((x) => !TURNED_DOWN.test(x) && !ELSEWHERE.test(x));
  const named: string[] = [];
  const bare: string[] = [];
  // "Home, Menu and Contact pages": the last word covers the whole list
  const allPages = isList || /\bpages[.!]*\s*$/i.test(quote);
  const other: string[] = [];
  for (const part of parts) {
    // "contact page with a form": the name is what comes before "page"; "one page for offers": what comes after
    const [, before, after] = /^(.*?)\bpage\b(.*)$/i.exec(part) ?? [];
    let name = pageName(before ?? part.replace(/\s+pages\b/i, ""));
    if (before !== undefined && NOT_A_NAME.test(name)) name = pageName(/^\s+(?:for|about)\s+(.+)$/i.exec(after)?.[1] ?? "");
    if (NOT_A_NAME.test(name) || name.split(/\s+/).length > 3) continue;
    if (before !== undefined || isList) named.push(name);
    else if (PAGE_NAMES.has(name)) bare.push(name);
    else if (!/^(?:we|i|it|they|you)\b/.test(name)) other.push(name);
  }
  // one bare word such as "gallery" may be a feature; a run of them is a list of pages
  if (allPages && bare.length >= 2) return [...named, ...bare, ...other];
  return allPages || bare.length >= 3 ? [...named, ...bare] : named;
}

/** Pages to price: the number the client gave, or else how many pages they named. 0 when they said neither. */
export function namedPages(ev: Evaluation): number {
  const count = ev.byId["pages.count"];
  if (count?.state === "ruled_out") return 0;
  if (count?.state === "confirmed" && count.evidence) {
    const said = findCounts(count.evidence.quote).find((c) => c.unit === "page");
    // "one page for the menu and one for contact" describes a page, it is not the total
    if (said && !(said.n === 1 && /\bpage\s+(?:for|about|with|showing)\b/i.test(count.evidence.quote))) return said.n;
  }
  const list = ev.byId["pages.list"];
  if (list?.state !== "confirmed") return 0;
  return new Set(list.evidences.filter((e) => !e.quote.endsWith("?")).flatMap((e) => pagesIn(e.quote))).size;
}

const hoursByNode = (ev: Evaluation) => Object.fromEntries(nodesFor(ev.projectType).map((n) => [n.id, n.hours ?? 0]));

export function buildQuote(ev: Evaluation, input: QuoteInput): Quote {
  const s = input.settings;
  const lines: QuoteLine[] = [];
  const hours = hoursByNode(ev);

  const pages = input.pages ?? namedPages(ev);
  if (pages > 0) lines.push({ id: "pages", label: `${pages} ${pages === 1 ? "page" : "pages"}`, working: `${pages} × ${s.pageRate}`, amount: round(pages * s.pageRate) });

  const hoursFor = (id: string) => input.hoursOverride?.[id] ?? hours[id] ?? 0;
  // a login is also "what the site must do": charge for it once, on its own line
  const coreCovered = chargedElsewhere(ev, (id) => ev.byId[id]?.state === "confirmed" && hoursFor(id) > 0);

  const notIncluded: Quote["notIncluded"] = [];
  for (const n of ev.nodes) {
    const h = hoursFor(n.id);
    if (n.component !== 2 || h <= 0 || (n.id === "features.core" && coreCovered)) continue;
    const label = n.id === "features.core" ? featureLabel(ev) : n.label;
    if (n.state === "confirmed") lines.push({ id: n.id, label, working: `${h} h × ${s.hourlyRate}`, amount: round(h * s.hourlyRate) });
    else if (n.state === "unclear") notIncluded.push({ id: n.id, label, why: n.note || "Mentioned, but not specific enough to price" });
  }

  const subtotal = lines.reduce((t, l) => t + l.amount, 0);
  const rush = input.daysToDeadline !== undefined && input.daysToDeadline >= 0 && input.daysToDeadline < s.rushThresholdDays ? round(subtotal * s.rushFactor) : 0;
  const rounds = input.revisionRounds ?? s.includedRevisions;
  const extras = Math.max(0, rounds - s.includedRevisions) * s.revisionFee;
  const taxable = subtotal + rush + extras;
  const tax = round((taxable * s.taxPct) / 100);

  const settled = ev.readiness.settled;
  return {
    lines,
    subtotal,
    rush,
    extras,
    taxable,
    tax,
    total: taxable + tax,
    notIncluded,
    risk: { level: riskLevel(settled), settled, total: ev.readiness.total, blockers: ev.readiness.components.filter((c) => !c.settled).map((c) => c.name) },
  };
}

export function quoteToText(q: Quote, o: { projectName: string; clientName?: string; currency?: string }): string {
  const cur = o.currency ?? "₹";
  const f = (n: number) => `${cur}${n.toLocaleString("en-IN")}`;
  const out = [`Quote: ${o.projectName}`, o.clientName ? `For: ${o.clientName}` : "", ""].filter((x, i) => x || i === 2);
  for (const l of q.lines) out.push(`${l.label}: ${f(l.amount)} (${l.working})`);
  if (q.rush) out.push(`Rush (tight deadline): ${f(q.rush)}`);
  if (q.extras) out.push(`Extra revision rounds: ${f(q.extras)}`);
  if (q.discount) out.push(`Discount: -${f(q.discount)}`);
  if (q.tax) out.push(`Tax: ${f(q.tax)}`);
  out.push("", `Total: ${f(q.total)}`);
  if (q.notIncluded.length) {
    out.push("", "Not included until confirmed:");
    for (const x of q.notIncluded) out.push(`- ${x.label}: ${x.why}`);
  }
  return out.join("\n");
}

/* ---------------- payment plan ---------------- */

export type PayStatus = "planned" | "invoiced" | "paid";
export type PayState = PayStatus | "overdue";

export interface Milestone {
  id: string;
  label: string;
  /** Share of the total, 0 to 100. */
  pct: number;
  amount: number;
  /** Extra work agreed later: its amount is its own, not a share of the quote. */
  fixed?: boolean;
  /** YYYY-MM-DD */
  due?: string;
  status: PayStatus;
  /** YYYY-MM-DD, when it was marked paid. */
  paidAt?: string;
  /** YYYY-MM-DD, when you last sent a reminder for it. */
  remindedAt?: string;
}

/** Amounts follow the percentages; the last row takes the rounding so the rows always add up to the total. Fixed rows are left alone. */
export function priceMilestones(total: number, ms: Milestone[]): Milestone[] {
  let used = 0;
  const last = ms.findLastIndex((m) => !m.fixed);
  return ms.map((m, i) => {
    if (m.fixed) return m;
    const amount = i === last ? total - used : round((total * m.pct) / 100);
    used += amount;
    return { ...m, amount };
  });
}

/** The deposit is due the day the quote is accepted: without a date it could never be late. */
export function defaultPlan(total: number, depositPct: number, deliveryDue?: string, acceptedOn?: string, newId: () => string = () => Math.random().toString(36).slice(2, 8)): Milestone[] {
  const dep = Math.min(100, Math.max(0, depositPct));
  const rows: Milestone[] = [];
  if (dep > 0) rows.push({ id: newId(), label: "Deposit", pct: dep, amount: 0, status: "planned", due: acceptedOn });
  if (dep < 100) rows.push({ id: newId(), label: dep > 0 ? "On delivery" : "Full payment", pct: 100 - dep, amount: 0, status: "planned", due: deliveryDue });
  return priceMilestones(total, rows);
}

export function milestoneState(m: Milestone, today: string): PayState {
  if (m.status === "paid") return "paid";
  if (m.due && m.due < today) return "overdue";
  return m.status;
}

export interface PlanTotals {
  total: number;
  paid: number;
  outstanding: number;
  overdue: number;
  /** pct of the rows add up to 100 */
  balanced: boolean;
}

export function planTotals(ms: Milestone[], today: string): PlanTotals {
  const t: PlanTotals = { total: 0, paid: 0, outstanding: 0, overdue: 0, balanced: Math.abs(ms.reduce((a, m) => a + (m.fixed ? 0 : m.pct), 0) - 100) < 0.01 };
  for (const m of ms) {
    t.total += m.amount;
    const st = milestoneState(m, today);
    if (st === "paid") t.paid += m.amount;
    else {
      t.outstanding += m.amount;
      if (st === "overdue") t.overdue += m.amount;
    }
  }
  return t;
}

/* ---------------- earnings ---------------- */

export interface EarnProject {
  id: string;
  name: string;
  clientName: string;
  stage: "quote" | "active" | "delivered" | "paid";
  /** Accepted quote total, if any. */
  total: number;
  milestones: Milestone[];
}

export interface EarningsRow {
  id: string;
  name: string;
  clientName: string;
  stage: EarnProject["stage"];
  total: number;
  paid: number;
  outstanding: number;
  overdue: number;
}

export interface Earnings {
  earned: number;
  outstanding: number;
  /** Money that is overdue. */
  atRisk: number;
  /** Due in the next 7 days, not yet paid. */
  dueThisWeek: number;
  /** Quotes sent and not accepted yet. */
  waitingOnReplies: number;
  /** Twelve months ending this month, oldest first. Key is YYYY-MM. */
  monthly: { month: string; amount: number }[];
  rows: EarningsRow[];
}

const addDaysIso = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function earnings(projects: EarnProject[], today: string): Earnings {
  const end = addDaysIso(today, 7);
  const e: Earnings = { earned: 0, outstanding: 0, atRisk: 0, dueThisWeek: 0, waitingOnReplies: 0, monthly: [], rows: [] };
  const [ty, tm] = today.split("-").map(Number);
  const months = new Map<string, number>();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(ty, tm - 1 - i, 1);
    months.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, 0);
  }

  for (const p of projects) {
    const t = planTotals(p.milestones, today);
    if (p.stage === "quote") e.waitingOnReplies += p.total;
    e.earned += t.paid;
    e.outstanding += t.outstanding;
    e.atRisk += t.overdue;
    for (const m of p.milestones) {
      if (m.status === "paid") {
        const key = (m.paidAt ?? today).slice(0, 7);
        if (months.has(key)) months.set(key, (months.get(key) ?? 0) + m.amount);
      } else if (m.due && m.due >= today && m.due <= end) e.dueThisWeek += m.amount;
    }
    e.rows.push({ id: p.id, name: p.name, clientName: p.clientName, stage: p.stage, total: p.total, paid: t.paid, outstanding: t.outstanding, overdue: t.overdue });
  }
  e.monthly = [...months].map(([month, amount]) => ({ month, amount }));
  e.rows.sort((a, b) => b.overdue - a.overdue || b.outstanding - a.outstanding || a.name.localeCompare(b.name));
  return e;
}

/* ---------------- who to chase ---------------- */

export interface ChaseItem {
  projectId: string;
  projectName: string;
  clientName: string;
  milestoneId: string;
  label: string;
  pct: number;
  amount: number;
  due?: string;
  /** Whole days past the due date; 0 when it is not late. */
  daysLate: number;
  remindedAt?: string;
}

export interface ChaseList {
  /** Late, and not reminded in the last few days. Oldest first. */
  late: ChaseItem[];
  /** Late, but you reminded them just now: give them time to answer. */
  reminded: ChaseItem[];
  /** Due today or in the next 7 days. */
  soon: ChaseItem[];
  /** Unpaid rows without a due date. They can never be late, so ask for one. */
  undated: ChaseItem[];
}

/** After a reminder, leave them alone for this many days. */
export const REMINDER_PAUSE_DAYS = 3;

// in UTC, so a clock change never makes a day shorter
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function chaseList(projects: EarnProject[], today: string): ChaseList {
  const out: ChaseList = { late: [], reminded: [], soon: [], undated: [] };
  for (const p of projects) {
    for (const m of p.milestones) {
      if (m.status === "paid" || m.amount <= 0) continue;
      const days = m.due ? daysBetween(m.due, today) : 0;
      const item: ChaseItem = {
        projectId: p.id, projectName: p.name, clientName: p.clientName, milestoneId: m.id, label: m.label, pct: m.pct, amount: m.amount,
        due: m.due, daysLate: Math.max(0, days), remindedAt: m.remindedAt,
      };
      if (!m.due) out.undated.push(item);
      else if (days > 0) (m.remindedAt && daysBetween(m.remindedAt, today) < REMINDER_PAUSE_DAYS ? out.reminded : out.late).push(item);
      else if (days >= -7) out.soon.push(item);
    }
  }
  const oldest = (a: ChaseItem, b: ChaseItem) => (a.due ?? "").localeCompare(b.due ?? "") || b.amount - a.amount;
  out.late.sort(oldest);
  out.reminded.sort(oldest);
  out.soon.sort(oldest);
  return out;
}

/** The points that decide when you get paid. Other open questions matter for the work, not for the money. */
const HOLDS_UP_MONEY = ["deadline.date", "payment.terms", "revisions.rounds", "signoff.approver"];

/** What is still unsettled and could hold up a payment. */
export function stuckPoints(ev: Evaluation, stage: EarnProject["stage"]): NodeResult[] {
  if (stage === "paid") return [];
  return HOLDS_UP_MONEY.filter((id) => !(id === "deadline.date" && stage === "delivered"))
    .map((id) => ev.byId[id])
    .filter((n) => n && n.state !== "confirmed" && n.state !== "ruled_out");
}

import { nodesFor, type Evaluation } from "./tree";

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

/** How many pages the client named: the comma or "and" separated list on the pages node. */
export function namedPages(ev: Evaluation): number {
  const n = ev.byId["pages.list"];
  if (!n || n.state !== "confirmed" || !n.value) return 0;
  return n.value.split(/,|\band\b|&/i).map((s) => s.trim()).filter(Boolean).length;
}

const hoursByNode = (ev: Evaluation) => Object.fromEntries(nodesFor(ev.projectType).map((n) => [n.id, n.hours ?? 0]));

export function buildQuote(ev: Evaluation, input: QuoteInput): Quote {
  const s = input.settings;
  const lines: QuoteLine[] = [];
  const hours = hoursByNode(ev);

  const pages = input.pages ?? namedPages(ev);
  if (pages > 0) lines.push({ id: "pages", label: `${pages} ${pages === 1 ? "page" : "pages"}`, working: `${pages} × ${s.pageRate}`, amount: round(pages * s.pageRate) });

  const notIncluded: Quote["notIncluded"] = [];
  for (const n of ev.nodes) {
    const h = input.hoursOverride?.[n.id] ?? hours[n.id] ?? 0;
    if (n.component !== 2 || h <= 0) continue;
    if (n.state === "confirmed") lines.push({ id: n.id, label: n.label, working: `${h} h × ${s.hourlyRate}`, amount: round(h * s.hourlyRate) });
    else if (n.state === "unclear") notIncluded.push({ id: n.id, label: n.label, why: n.note || "Mentioned, but not specific enough to price" });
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
  /** YYYY-MM-DD */
  due?: string;
  status: PayStatus;
  /** YYYY-MM-DD, when it was marked paid. */
  paidAt?: string;
}

/** Amounts follow the percentages; the last row takes the rounding so the rows always add up to the total. */
export function priceMilestones(total: number, ms: Milestone[]): Milestone[] {
  let used = 0;
  return ms.map((m, i) => {
    const amount = i === ms.length - 1 ? total - used : round((total * m.pct) / 100);
    used += amount;
    return { ...m, amount };
  });
}

export function defaultPlan(total: number, depositPct: number, deliveryDue?: string, newId: () => string = () => Math.random().toString(36).slice(2, 8)): Milestone[] {
  const dep = Math.min(100, Math.max(0, depositPct));
  const rows: Milestone[] = [];
  if (dep > 0) rows.push({ id: newId(), label: "Deposit", pct: dep, amount: 0, status: "planned" });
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
  const t: PlanTotals = { total: 0, paid: 0, outstanding: 0, overdue: 0, balanced: Math.abs(ms.reduce((a, m) => a + m.pct, 0) - 100) < 0.01 };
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


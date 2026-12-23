import { analyse, topicCounts, type Analysis } from "@/lib/engine";
import type { Project } from "@/lib/projects";
import { inr } from "@/lib/money";

export type EventKind = "submit" | "reply" | "payment" | "reminder";

export interface AgendaEvent {
  id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  kind: EventKind;
  /** "Bella's reply due", "submit", "follow up" */
  label: string;
  overdue: boolean;
}

export const REPLY_WAIT_DAYS = 3;

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

const first = (s: string) => s.trim().split(/\s+/)[0] || s;

/**
 * The dates we already hold for a project: the confirmed deadline ("submit") and an expected reply for every message
 * you marked as sent that the client has not answered since. A reply that is late becomes a follow-up.
 */
export function eventsFor(p: Project, a: Analysis, today: Date): AgendaEvent[] {
  const out: AgendaEvent[] = [];
  const t = isoDay(today);
  const who = first(p.clientName || p.name);

  const dl = a.evaluation.byId["deadline.date"];
  if (dl?.state === "confirmed" && dl.value && /^\d{4}-\d{2}-\d{2}$/.test(dl.value)) {
    out.push({ id: `${p.id}:submit`, projectId: p.id, projectName: p.name, clientName: p.clientName, date: dl.value, kind: "submit", label: `${who}'s submit`, overdue: dl.value < t && p.stage !== "delivered" && p.stage !== "paid" });
  }

  const drafts = (p.drafts ?? []).filter((d) => Boolean(d.sentAt));
  let lastClient = 0;
  if (drafts.length > 0) {
    const earliestSent = Math.min(...drafts.map((d) => Date.parse(d.sentAt!)));
    for (const x of p.pastes) {
      const at = Date.parse(x.at) || 0;
      if (at <= earliestSent || at <= lastClient) continue;
      if (x.source === "client_link") {
        lastClient = at;
        continue;
      }
      const parsed = analyse(x.text, {
        sourceType: x.sourceType,
        restore: x.restore,
        roles: p.roles,
        projectType: p.projectType,
      });
      if (parsed.clean.messages.some((m) => m.role === "client")) lastClient = at;
    }
  }
  for (const d of drafts) {
    const sent = Date.parse(d.sentAt!);
    if (lastClient > sent) continue; // they answered after this message
    const due = isoDay(addDays(new Date(sent), REPLY_WAIT_DAYS));
    const late = due < t;
    out.push({ id: `${p.id}:reply:${d.id}`, projectId: p.id, projectName: p.name, clientName: p.clientName, date: due, kind: "reply", label: late ? `${who} · follow up` : `${who}'s reply due`, overdue: late });
  }
  // payments still to come
  for (const m of p.plan ?? []) {
    if (m.status === "paid" || !m.due) continue;
    const late = m.due < t;
    out.push({ id: `${p.id}:pay:${m.id}`, projectId: p.id, projectName: p.name, clientName: p.clientName, date: m.due, kind: "payment", label: `${inr(m.amount)} ${late ? "overdue" : "due"}`, overdue: late });
  }

  // reminders the user added
  for (const r of p.reminders ?? []) {
    if (r.done) continue;
    out.push({ id: `${p.id}:rem:${r.id}`, projectId: p.id, projectName: p.name, clientName: p.clientName, date: r.date, kind: r.kind === "payment" ? "payment" : r.kind === "delivery" ? "submit" : "reminder", label: r.text || (r.kind === "renewal" ? "Domain renewal" : r.kind === "delivery" ? "Delivery" : "Reminder"), overdue: r.date < t });
  }
  return out;
}

export interface ProjectRow {
  project: Project;
  analysis: Analysis;
  events: AgendaEvent[];
  openQuestions: number;
  /** The nearest thing coming up, or the oldest overdue thing. */
  next?: AgendaEvent;
  overdue: boolean;
}

export function rowFor(project: Project, analysis: Analysis, today: Date): ProjectRow {
  const events = eventsFor(project, analysis, today);
  const openQuestions = Object.values(topicCounts(analysis)).reduce((x, y) => x + y, 0);
  const sorted = [...events].sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.date.localeCompare(b.date));
  return { project, analysis, events, openQuestions, next: sorted[0], overdue: events.some((e) => e.overdue) };
}

/** Projects that need you most come first: anything overdue, then the most open questions. */
export function byAttention(a: ProjectRow, b: ProjectRow) {
  return Number(b.overdue) - Number(a.overdue) || b.openQuestions - a.openQuestions || a.project.name.localeCompare(b.project.name);
}

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CountUp from "@/components/reactbits/CountUp";
import { cn } from "@/lib/cn";
import { addDays, byAttention, isoDay, rowFor, type AgendaEvent } from "@/lib/agenda";
import { addReminder, useProjects, type ReminderKind, type Stage } from "@/lib/projects";
import { useToast } from "@/components/ui/Toast";
import { earningsFor } from "@/lib/earnings";
import { useCollectAll } from "@/lib/share/client";
import { inr, inrShort } from "@/lib/money";
import { usePhone } from "@/lib/useMedia";
import { usePrefs } from "@/lib/prefs";
import { Button } from "@/components/ui/Button";
import { analyseProject } from "@/lib/useAnalysis";
import { CalendarCard, DOT, Legend } from "./CalendarCard";
import { FolderCard, NewTile } from "./FolderCard";

const STAGES: Stage[] = ["quote", "active", "delivered", "paid"];
const STAGE_LABEL: Record<Stage, string> = { quote: "Quote", active: "Active", delivered: "Delivered", paid: "Paid" };

/** One number. `wide` lets an odd last card fill its row on a phone, laid out as a single line. */
function Stat({ label, value, money, tone, wide }: { label: string; value: number; money?: boolean; tone: string; wide?: boolean }) {
  const phone = usePhone();
  return (
    <div className={cn("relative flex h-full flex-col justify-between overflow-hidden rounded-card px-3.5 py-3 md:rounded-panel md:px-5 md:py-4", wide && "max-md:col-span-2 max-md:flex-row max-md:items-center", tone)}>
      {/* the same soft circles as the landing page's call-to-action */}
      {phone ? null : (
        <>
          <span aria-hidden className="absolute -top-12 -right-8 size-28 rounded-full bg-black/10" style={{ animation: "land-bob 5s ease-in-out infinite" }} />
          <span aria-hidden className="absolute right-16 -bottom-14 size-24 rounded-full bg-black/10" style={{ animation: "land-bob 6s ease-in-out 1s infinite" }} />
        </>
      )}
      <p className="mono-label relative !text-[0.8125rem] !text-ink md:!text-[0.875rem]">{label}</p>
      <p className={cn("relative font-display text-[clamp(1.25rem,6.6vw,1.625rem)] leading-none font-extrabold tracking-[-0.04em] md:mt-2 md:text-[clamp(2rem,3vw,3.5rem)]", !wide && "mt-1.5")}>
        {phone ? (money ? (value >= 1_000_000 ? inrShort(value) : inr(value)) : value) : <CountUp key={value} to={value} from={0} duration={0.8} trigger="load" prefix={money ? "₹" : ""} separator="," />}
      </p>
    </div>
  );
}

const KINDS: { id: ReminderKind; label: string }[] = [
  { id: "reminder", label: "Reminder" },
  { id: "delivery", label: "Delivery" },
  { id: "payment", label: "Payment due" },
  { id: "renewal", label: "Domain renewal" },
];

/** Click a day on the calendar, pick a project, add a reminder. */
function AddReminder({ date, projects, onDone }: { date: string; projects: { id: string; name: string }[]; onDone: () => void }) {
  const [pid, setPid] = useState(projects[0]?.id ?? "");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<ReminderKind>("reminder");
  if (!projects.length) return null;
  return (
    <form
      aria-label="Add a reminder"
      className="flex flex-col gap-3 panel-cream rounded-card border-2 border-ink/40 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        addReminder(pid, { date, text: text.trim(), kind });
        setText("");
        onDone();
      }}
    >
      <p className="mono-label">Add for {new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long" })}</p>
      <label className="flex flex-col gap-1 text-[0.9375rem]">
        Project
        <select value={pid} onChange={(e) => setPid(e.target.value)} className="min-h-11 rounded-btn border border-ink/25 bg-card px-3">
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[0.9375rem]">
        What
        <select value={kind} onChange={(e) => setKind(e.target.value as ReminderKind)} className="min-h-11 rounded-btn border border-ink/25 bg-card px-3">
          {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[0.9375rem]">
        Note (optional)
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Call Rohan about the logo" className="min-h-11 rounded-btn border border-ink/25 bg-card px-3" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" variant="dark" size="sm">Add reminder</Button>
        <Button variant="outline" size="sm" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

function AgendaGroup({ title, items }: { title: string; items: AgendaEvent[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mono-label">{title}</h3>
      <ul className="mt-2 flex flex-col gap-1">
        {items.map((e) => (
          <li key={e.id}>
            <Link href={`/p/${e.projectId}`} className="flex min-h-11 items-center gap-3 rounded-btn px-2 text-[1rem] hover:bg-ink/5">
              <i className={cn("size-3 shrink-0 rounded-full", DOT[e.overdue ? "overdue" : e.kind])} />
              <span className="min-w-0 truncate">
                {e.overdue ? e.label : `${new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${e.label}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Home, as in the layout reference: money strip, stage filters, folders (about 70%), calendar and agenda (about 30%). */
export function HomeView() {
  const projects = useProjects();
  const { toast } = useToast();
  useCollectAll(toast);
  const [filter, setFilter] = useState<Stage | "all">("all");
  const [day, setDay] = useState<string | null>(null);
  const prefs = usePrefs();
  const today = useMemo(() => new Date(), []);

  const rows = useMemo(() => (projects ?? []).map((p) => rowFor(p, analyseProject(p).analysis, today)).sort(byAttention), [projects, today]);
  const events = useMemo(() => rows.flatMap((r) => r.events), [rows]);
  const money = useMemo(
    () => earningsFor(projects ?? [], prefs.quote, today, new Map(rows.map((r) => [r.project.id, r.analysis]))),
    [projects, prefs.quote, today, rows],
  );

  if (projects === null) return null;

  const shown = rows.filter((r) => filter === "all" || r.project.stage === filter);
  const t = isoDay(today);
  const weekEnd = isoDay(addDays(today, 7));
  const overdue = events.filter((e) => e.overdue);
  const week = events.filter((e) => !e.overdue && e.date >= t && e.date <= weekEnd).sort((a, b) => a.date.localeCompare(b.date));
  const openQs = rows.reduce((n, r) => n + r.openQuestions, 0);

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4 md:pt-2">
        <h1 className="font-display text-[clamp(2.125rem,3.6vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
          Today
        </h1>
        <p className="text-[1rem] text-mute md:text-[1.125rem]">Across {rows.length} {rows.length === 1 ? "project" : "projects"}</p>
      </div>

      <section aria-label="Money strip" className={cn("grid grid-cols-2 gap-2.5 md:gap-4", money.atRisk > 0 ? "lg:grid-cols-4" : "md:grid-cols-3")}>
        <Stat tone="bg-watermelon" label="Waiting on replies" value={money.waitingOnReplies} money />
        <Stat tone="bg-cantaloupe" label="Due this week" value={money.dueThisWeek} money />
        <Stat tone="bg-lavender" label="Open questions" value={openQs} wide={money.atRisk <= 0} />
        {money.atRisk > 0 ? <Link href="/earnings" aria-label="Late payments: see who to chase" className="rounded-panel"><Stat tone="bg-cantaloupe" label="Late payments · chase" value={money.atRisk} money /></Link> : null}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col gap-3 md:gap-4">
          {/* one row that scrolls sideways on a phone, instead of wrapping onto a second line */}
          <div className="flex items-center gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 max-md:[scrollbar-width:none] md:flex-wrap">
            {(["all", ...STAGES] as const).map((s) => {
              const n = s === "all" ? rows.length : rows.filter((r) => r.project.stage === s).length;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={filter === s}
                  onClick={() => setFilter(s)}
                  className={cn("min-h-11 shrink-0 rounded-full border px-4 text-[0.9375rem] font-semibold transition-colors md:px-5 md:text-[1rem]", filter === s ? "border-watermelon bg-watermelon text-ink" : "border-ink/25 bg-card hover:border-ink")}
                >
                  {s === "all" ? "All" : STAGE_LABEL[s]} {n}
                </button>
              );
            })}
            <span className="ml-auto hidden text-[1rem] text-mute md:inline">Needs attention first</span>
          </div>
          <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-3 md:auto-rows-fr md:gap-4", rows.length > 0 && "md:grid-cols-2 min-[1700px]:grid-cols-3")}>
            {shown.map((r) => <FolderCard key={r.project.id} row={r} />)}
            <NewTile empty={rows.length === 0} />
          </div>
        </div>

        {/* tablet: calendar and agenda side by side; phone and laptop: one column */}
        <aside className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-[minmax(0,1fr)]">
          <CalendarCard events={events} today={today} selected={day} onSelect={(d) => setDay((cur) => (cur === d ? null : d))} />
          <div className="flex min-w-0 flex-col gap-3 md:gap-4">
          {day ? <AddReminder date={day} projects={projects.map((p) => ({ id: p.id, name: p.name }))} onDone={() => setDay(null)} /> : null}
          <section aria-label="Agenda" className="flex flex-col gap-4 panel-cream rounded-card border border-line p-4 md:p-5">
            {overdue.length + week.length === 0 ? (
              <p className="text-[0.9375rem] text-mute">Nothing due this week. Dates appear here when a deadline is confirmed or you mark a message as sent.</p>
            ) : (
              <>
                <AgendaGroup title="Overdue" items={overdue} />
                <AgendaGroup title="This week" items={week} />
              </>
            )}
          </section>
          <Legend />
          </div>
        </aside>
      </div>
    </div>
  );
}

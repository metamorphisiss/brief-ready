"use client";

import Link from "next/link";
import { useMemo } from "react";
import { InsightsCard } from "@/components/earnings/InsightsCard";
import { Card, MonoLabel } from "@/components/ui/Card";
import CountUp from "@/components/reactbits/CountUp";
import { ChaseList } from "@/components/earnings/ChaseList";
import { earnings } from "@/lib/engine";
import { earnProjects, iso } from "@/lib/earnings";
import { inr, inrShort } from "@/lib/money";
import { usePrefs } from "@/lib/prefs";
import { useProjects } from "@/lib/projects";
import { cn } from "@/lib/cn";

function Big({ label, value, tone }: { label: string; value: number; tone: "plain" | "lavender" | "cantaloupe" | "watermelon" }) {
  return (
    <Card tone={tone} className="flex flex-col gap-2">
      <MonoLabel tone={tone === "plain" ? undefined : tone}>{label}</MonoLabel>
      <p className="font-display text-[clamp(1.875rem,3.4vw,2.875rem)] leading-none font-bold tracking-tight">
        <CountUp key={value} to={value} from={0} duration={0.9} trigger="load" prefix="₹" separator="," />
      </p>
    </Card>
  );
}

const monthName = (key: string) => new Date(key + "-01T00:00:00").toLocaleDateString("en-IN", { month: "short" });

/** On a phone the chart scrolls sideways: start at this month, not a year ago. */
const showLatest = (el: HTMLDivElement | null) => {
  if (el) el.scrollLeft = el.scrollWidth;
};

/** Money, simply: what you earned, what is waiting, what is late. Everything comes from payment-plan rows. */
export function EarningsView() {
  const projects = useProjects();
  const prefs = usePrefs();
  const today = useMemo(() => new Date(), []);
  const money = useMemo(() => (projects ? earnProjects(projects, prefs.quote, today) : null), [projects, prefs.quote, today]);
  const e = useMemo(() => (money ? earnings(money, iso(today)) : null), [money, today]);
  if (!projects || !money || !e) return null;

  const max = Math.max(1, ...e.monthly.map((m) => m.amount));
  const empty = e.rows.every((r) => r.total === 0);

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <MonoLabel tone="cantaloupe">Earnings</MonoLabel>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.04em] md:text-5xl">Earnings</h1>
      </div>

      {projects.some((p) => p.plan?.length) ? <ChaseList projects={projects} rows={money} today={iso(today)} /> : null}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Big label="Earned" value={e.earned} tone="lavender" />
        <Big label="Waiting" value={e.outstanding} tone="plain" />
        <Big label="Late" value={e.atRisk} tone={e.atRisk > 0 ? "watermelon" : "plain"} />
        <Big label="Due this week" value={e.dueThisWeek} tone="cantaloupe" />
      </div>

      <Card className="flex flex-col gap-4">
        <MonoLabel>Last 12 months</MonoLabel>
        <div ref={showLatest} className="overflow-x-auto pb-1">
          <ol className="flex h-44 min-w-[32rem] items-end gap-2" aria-label="Money received each month">
            {e.monthly.map((m) => (
              <li key={m.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${monthName(m.month)}: ${inr(m.amount)}`}>
                <span className="whitespace-nowrap text-[0.75rem] text-mute sm:text-[0.875rem]">{m.amount ? <><span className="lg:hidden">{inrShort(m.amount)}</span><span className="hidden lg:inline">{inr(m.amount)}</span></> : ""}</span>
                <span className={cn("w-full rounded-t-md", m.amount ? "bg-ink" : "bg-ink/10")} style={{ height: `${m.amount ? Math.max(6, (m.amount / max) * 100) : 4}%` }} />
                <span className="whitespace-nowrap font-mono text-[0.75rem] text-mute sm:text-[0.875rem]">{monthName(m.month)}</span>
              </li>
            ))}
          </ol>
        </div>
      </Card>

      <Card className="flex flex-col gap-3">
        <MonoLabel>By project</MonoLabel>
        {empty ? (
          <p className="text-[1rem] text-mute">
            No money yet. Open a project, build its quote, and press <b className="text-ink">Accept quote</b>. The payment plan it creates is what fills this page. <Link href="/home" className="font-semibold text-ink underline underline-offset-4">Go to Home</Link>
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-[1rem]">
              <thead>
                <tr className="mono-label"><th className="py-2 font-medium">Project</th><th className="py-2 font-medium">Stage</th><th className="py-2 text-right font-medium">Total</th><th className="py-2 text-right font-medium">Paid</th><th className="py-2 text-right font-medium">Waiting</th><th className="py-2 text-right font-medium">Late</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {e.rows.filter((r) => r.total > 0).map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3"><Link href={`/p/${r.id}`} className="font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{r.name}</Link><span className="block text-[0.875rem] text-mute">{r.clientName}</span></td>
                    <td className="py-3 pr-3 capitalize">{r.stage}</td>
                    <td className="py-3 text-right">{inr(r.total)}</td>
                    <td className="py-3 text-right">{inr(r.paid)}</td>
                    <td className="py-3 text-right">{inr(r.outstanding)}</td>
                    <td className={cn("py-3 text-right", r.overdue > 0 && "font-semibold text-watermelon-text")}>{r.overdue ? inr(r.overdue) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <InsightsCard />
    </div>
  );
}

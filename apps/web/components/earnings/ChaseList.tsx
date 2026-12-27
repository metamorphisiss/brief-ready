"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { MessageSheet } from "@/components/project/MessageSheet";
import { SettleSheet } from "@/components/project/SettleSheet";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { iso, stuckProjects } from "@/lib/earnings";
import { chaseList, type ChaseItem, type EarnProject } from "@/lib/engine";
import { inr } from "@/lib/money";
import { paymentReminder } from "@/lib/paymentReminder";
import { usePrefs } from "@/lib/prefs";
import { markPaid, markReminded, setDue, type Project } from "@/lib/projects";
import { analyseProject } from "@/lib/useAnalysis";

const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

function when(i: ChaseItem, today: string) {
  if (!i.due) return "No date";
  if (i.daysLate) return `${days(i.daysLate)} late`;
  return i.due === today ? "Due today" : `Due ${day(i.due)}`;
}

/** The client's own words about paying, only when they settled it. */
function agreedTerms(p: Project) {
  const n = analyseProject(p).analysis.evaluation.byId["payment.terms"];
  return n?.state === "confirmed" ? n.evidence?.quote : undefined;
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-[1.0625rem] font-bold">{title}</h3>
      {note ? <p className="text-[0.9375rem] text-mute">{note}</p> : null}
      <ul className="flex flex-col divide-y divide-line">{children}</ul>
    </section>
  );
}

function Row({ item, today, late, children }: { item: ChaseItem; today: string; late?: boolean; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <b className="font-display text-[1.375rem] tracking-tight">{inr(item.amount)}</b>
          <span className={late ? "rounded-chip bg-watermelon px-2 py-0.5 text-[0.875rem] font-semibold text-ink" : "text-[0.9375rem] text-mute"}>{when(item, today)}</span>
        </p>
        <p className="text-[0.9375rem]">
          {item.clientName ? <b>{item.clientName} · </b> : null}{item.label} ·{" "}
          <Link href={`/p/${item.projectId}`} className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{item.projectName}</Link>
          {item.remindedAt ? <span className="text-mute"> · Reminded {day(item.remindedAt)}</span> : null}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

/** Saved with a button: a date box reports half-typed years as real dates. */
function DateBox({ item }: { item: ChaseItem }) {
  const [due, setValue] = useState("");
  return (
    <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (due) setDue(item.projectId, item.milestoneId, due); }}>
      <input type="date" required aria-label={`Due date for ${item.label}, ${item.projectName}`} value={due} onChange={(e) => setValue(e.target.value)} className="min-h-9 rounded-btn border border-ink/25 bg-card px-3 text-[0.9375rem]" />
      <Button type="submit" variant="outline" size="sm" disabled={!due}>Set date</Button>
    </form>
  );
}

/** Who owes you money, what to do about it, and which money could get stuck. */
export function ChaseList({ projects, rows, today }: { projects: Project[]; rows: EarnProject[]; today: string }) {
  const { toast } = useToast();
  const { upiId } = usePrefs();
  const [reminding, setReminding] = useState<ChaseItem | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const chase = useMemo(() => chaseList(rows, today), [rows, today]);
  const stuck = useMemo(() => stuckProjects(projects), [projects]);

  const total = chase.late.reduce((t, i) => t + i.amount, 0);
  const nothing = !chase.late.length && !chase.reminded.length && !chase.soon.length && !chase.undated.length;
  const target = reminding ? projects.find((p) => p.id === reminding.projectId) : undefined;
  const agreed = useMemo(() => (target ? agreedTerms(target) : undefined), [target]);
  const asked = stuck.find((s) => s.project.id === asking);

  function paid(i: ChaseItem) {
    const undo = markPaid(i.projectId, i.milestoneId, iso(new Date()));
    toast(`${inr(i.amount)} marked as paid.`, { label: "Undo", run: undo });
  }
  const actions = (i: ChaseItem) => (
    <>
      <Button variant="dark" size="sm" onClick={() => paid(i)} aria-label={`Mark paid: ${inr(i.amount)}, ${i.projectName}`}>Mark paid</Button>
      <Button variant="outline" size="sm" onClick={() => setReminding(i)} aria-label={`Write reminder: ${inr(i.amount)}, ${i.projectName}`}>Write reminder</Button>
    </>
  );

  return (
    <Card tone={chase.late.length ? "watermelon" : "plain"} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <MonoLabel tone={chase.late.length ? "watermelon" : "lavender"}>Chase today</MonoLabel>
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {chase.late.length ? `${inr(total)} to chase` : nothing ? "You're all caught up" : "Nobody to chase today"}
        </h2>
      </div>

      {chase.late.length ? <Group title="Late">{chase.late.map((i) => <Row key={i.projectId + i.milestoneId} item={i} today={today} late>{actions(i)}</Row>)}</Group> : null}
      {chase.reminded.length ? <Group title="Reminded, waiting for an answer" note="They come back to the list 3 days after your reminder.">{chase.reminded.map((i) => <Row key={i.projectId + i.milestoneId} item={i} today={today} late>{actions(i)}</Row>)}</Group> : null}
      {chase.soon.length ? <Group title="Due in the next 7 days">{chase.soon.map((i) => <Row key={i.projectId + i.milestoneId} item={i} today={today}>{actions(i)}</Row>)}</Group> : null}
      {chase.undated.length ? <Group title="No date set" note="Without a date these can never show as late.">{chase.undated.map((i) => <Row key={i.projectId + i.milestoneId} item={i} today={today}><DateBox item={i} />{actions(i)}</Row>)}</Group> : null}

      {stuck.length ? (
        <Group title="Could get stuck" note="Settle these now, so the payment is not held up later.">
          {stuck.map((s) => (
            <li key={s.project.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
              <p className="min-w-0 text-[0.9375rem]">
                <b>{inr(s.amount)}</b> · <Link href={`/p/${s.project.id}`} className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{s.project.name}</Link>
                <span className="block text-mute">Not settled: {s.points.map((n) => n.label).join(", ")}</span>
              </p>
              <Button variant="outline" size="sm" onClick={() => setAsking(s.project.id)} aria-label={`Ask the client about ${s.project.name}`}>Ask the client</Button>
            </li>
          ))}
        </Group>
      ) : null}

      {reminding && target ? (
        <MessageSheet
          title={`Remind ${target.clientName || "the client"}`}
          clientName={target.clientName}
          subjectName={target.name}
          contact={target.contact}
          write={(base) => paymentReminder({ ...base, label: reminding.label, pct: reminding.pct, amount: reminding.amount, due: reminding.due, today, acceptedAt: target.quote?.acceptedAt, agreed, upiId })}
          onSent={() => {
            markReminded(reminding.projectId, reminding.milestoneId, iso(new Date()));
            setReminding(null);
            toast("Reminder noted.");
          }}
          onClose={() => setReminding(null)}
        />
      ) : null}
      {asked ? <SettleSheet project={asked.project} points={asked.points} onClose={() => setAsking(null)} /> : null}
    </Card>
  );
}

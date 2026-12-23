"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { DOT } from "@/components/home/CalendarCard";
import { eventsFor } from "@/lib/agenda";
import type { Analysis } from "@/lib/engine";
import { addReminder, removeReminder, updateReminder, type Project, type ReminderKind } from "@/lib/projects";
import { cn } from "@/lib/cn";

const KINDS: { id: ReminderKind; label: string }[] = [
  { id: "reminder", label: "Reminder" },
  { id: "delivery", label: "Delivery" },
  { id: "payment", label: "Payment due" },
  { id: "renewal", label: "Domain renewal" },
];

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem]";
const dayLabel = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Dates for this project: submit, expected replies, payments, and reminders you add. Same events as the Home calendar. */
export function ComingUp({ project, analysis }: { project: Project; analysis: Analysis }) {
  const events = useMemo(() => eventsFor(project, analysis, new Date()).sort((a, b) => a.date.localeCompare(b.date)), [project, analysis]);
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState("");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<ReminderKind>("reminder");
  const mine = project.reminders ?? [];

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <MonoLabel>Coming up</MonoLabel>
        <button type="button" onClick={() => setAdding((a) => !a)} aria-expanded={adding} className="min-h-9 text-[0.9375rem] font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
          {adding ? "Close" : "Add a date"}
        </button>
      </div>

      {adding ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-btn border border-line bg-white/60 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!date) return;
            addReminder(project.id, { date, text: text.trim(), kind });
            setText("");
            setDate("");
            setAdding(false);
          }}
        >
          <label className="flex flex-col gap-1 text-[0.875rem] text-mute">Date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={cn(field, "text-ink")} /></label>
          <label className="flex flex-col gap-1 text-[0.875rem] text-mute">
            What
            <select value={kind} onChange={(e) => setKind(e.target.value as ReminderKind)} className={cn(field, "text-ink")}>
              {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[0.875rem] text-mute">Note (optional)<input value={text} onChange={(e) => setText(e.target.value)} placeholder="Send the final files" className={cn(field, "text-ink")} /></label>
          <Button type="submit" variant="dark" size="sm" className="self-start">Add</Button>
        </form>
      ) : null}

      {events.length === 0 ? (
        <p className="mt-3 text-[1rem] text-mute">No dates yet. A confirmed deadline, a message you mark as sent, a payment plan or a date you add shows up here.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {events.map((e) => (
            <li key={e.id} className="flex items-center gap-3 text-[1rem]">
              <i className={cn("size-3 shrink-0 rounded-full", DOT[e.overdue ? "overdue" : e.kind])} />
              <span>{dayLabel(e.date)} · {e.kind === "submit" && e.label.endsWith("submit") ? "submit" : e.kind === "reply" && !e.overdue ? "reply due" : e.label}</span>
            </li>
          ))}
        </ul>
      )}

      {mine.length ? (
        <ul className="mt-4 flex flex-col gap-1 border-t border-line pt-3" aria-label="Your reminders">
          {mine.map((r) => (
            <li key={r.id} className="flex items-center gap-2 text-[0.9375rem]">
              <label className="flex min-h-9 flex-1 items-center gap-2">
                <input type="checkbox" checked={!!r.done} onChange={(e) => updateReminder(project.id, r.id, { done: e.target.checked })} className="size-5" />
                <span className={cn(r.done && "text-mute line-through")}>{dayLabel(r.date)} · {r.text || KINDS.find((k) => k.id === r.kind)?.label}</span>
              </label>
              <button type="button" aria-label={`Remove reminder ${r.text}`} onClick={() => removeReminder(project.id, r.id)} className="min-h-9 px-2 text-[0.875rem] font-semibold text-mute underline underline-offset-4 hover:text-ink">Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      <Link href="/home" className="mt-3 inline-block text-[0.9375rem] font-semibold underline decoration-ink/30 underline-offset-4">See the calendar on Home</Link>
    </Card>
  );
}

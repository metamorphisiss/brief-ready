"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { isoDay, type AgendaEvent, type EventKind } from "@/lib/agenda";

export const DOT: Record<EventKind | "overdue", string> = {
  submit: "bg-lavender-text",
  reply: "bg-cantaloupe",
  payment: "bg-lemon",
  reminder: "bg-ink",
  overdue: "bg-watermelon",
};

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function CalendarCard({ events, today, selected, onSelect }: { events: AgendaEvent[]; today: Date; selected?: string | null; onSelect?: (iso: string) => void }) {
  const [view, setView] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const y = view.getFullYear();
  const m = view.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const t = isoDay(today);
  const byDay = new Map<string, AgendaEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);

  return (
    <section aria-label="Calendar" className="panel-cream rounded-card border border-line px-4 py-3 md:p-5">
      <div className="flex items-center justify-between">
        <h2 className="mono-label">{view.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
        <div className="flex gap-1">
          <button type="button" aria-label="Previous month" onClick={() => setView(new Date(y, m - 1, 1))} className="grid size-11 place-items-center rounded-full hover:bg-ink/5">
            <ChevronLeftIcon width={20} height={20} />
          </button>
          <button type="button" aria-label="Next month" onClick={() => setView(new Date(y, m + 1, 1))} className="grid size-11 place-items-center rounded-full hover:bg-ink/5">
            <ChevronRightIcon width={20} height={20} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center md:mt-1 font-mono text-[0.875rem] text-mute">
        {DAYS.map((d, i) => <span key={i} className="py-1">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 text-center md:gap-y-0.5">
        {cells.map((d, i) => {
          if (!d) return <span key={i} />;
          const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const ev = byDay.get(iso) ?? [];
          const isToday = iso === t;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect?.(iso)}
              aria-pressed={selected === iso}
              aria-label={`${d} ${view.toLocaleDateString("en-IN", { month: "long" })}${ev.length ? ", " + ev.map((e) => e.label).join(", ") : ""}. Add a reminder`}
              title={ev.map((e) => e.label).join(", ") || "Add a reminder"}
              className={cn("mx-auto flex h-9 w-10 flex-col items-center justify-center rounded-btn text-[1rem] transition-colors hover:bg-ink/10", isToday && "bg-lavender font-semibold", ev.length > 0 && !isToday && "bg-white/50", selected === iso && "ring-2 ring-ink")}
            >
              {d}
              <span className="flex h-1.5 gap-0.5">
                {ev.slice(0, 3).map((e) => <i key={e.id} className={cn("size-1.5 rounded-full", DOT[e.overdue ? "overdue" : e.kind])} />)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[0.875rem] text-mute" aria-label="Legend">
      {([["submit", "Submit"], ["reply", "Reply / follow-up"], ["payment", "Payment"], ["reminder", "Reminder"], ["overdue", "Overdue"]] as const).map(([k, l]) => (
        <li key={k} className="flex items-center gap-1.5"><i className={cn("size-2.5 rounded-full", DOT[k])} />{l}</li>
      ))}
    </ul>
  );
}

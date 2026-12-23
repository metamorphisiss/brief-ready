"use client";

import { useState } from "react";
import CountUp from "@/components/reactbits/CountUp";
import { CheckIcon, DashIcon } from "@/components/ui/icons";
import type { Readiness } from "@/lib/engine";
import { cn } from "@/lib/cn";

/** n of 8 as a ring with a counting-up number (React Bits CountUp). Click for what still blocks each part. */
export function ReadinessRing({ readiness, labels }: { readiness: Readiness; labels: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const r = 30;
  const c = 2 * Math.PI * r;
  const frac = readiness.settled / readiness.total;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${readiness.settled} of ${readiness.total} parts settled. Show details`}
        className="flex min-h-[4.5rem] items-center gap-3 rounded-card border border-ink/20 bg-card py-2 pr-4 pl-2 text-left text-ink shadow-[0_0.375rem_1.25rem_rgba(13,42,40,0.25)] hover:border-ink/40"
      >
        <span className="relative grid size-[4.25rem] place-items-center">
          <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="36" cy="36" r={r} fill="none" stroke="var(--lavender)" strokeOpacity="0.35" strokeWidth="7" />
            <circle
              cx="36" cy="36" r={r} fill="none" stroke="var(--watermelon)" strokeWidth="7" strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
              className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
            />
          </svg>
          <span className="font-display text-2xl leading-none font-bold">
            <CountUp key={readiness.settled} to={readiness.settled} from={0} duration={0.9} trigger="load" />
          </span>
        </span>
        <span>
          <span className="mono-label block">Ready to quote</span>
          <span className="font-display text-lg font-bold">{readiness.settled} of {readiness.total}</span>
        </span>
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-[min(92vw,22.5rem)] rounded-card border border-line bg-card p-4 text-ink shadow-[0_0.75rem_2rem_rgba(23,18,43,0.18)]">
          <ul className="flex flex-col gap-2">
            {readiness.components.map((c) => (
              <li key={c.id} className="flex items-start gap-3 text-[0.9375rem]">
                <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", c.settled ? "bg-lavender" : "border border-dashed border-mute/60")}>
                  {c.settled ? <CheckIcon width={14} height={14} /> : <DashIcon width={14} height={14} />}
                </span>
                <span>
                  <b>{c.name}</b>
                  {!c.settled && c.blockers.length ? (
                    <span className="block text-mute">Waiting on: {c.blockers.map((b) => labels[b] ?? b).join(", ")}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

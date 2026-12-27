"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { PlusIcon } from "@/components/ui/icons";
import { CalendarIcon, ClockIcon } from "@/components/ui/icons";
import { DemoTag } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import { TYPE_LABEL } from "@/lib/labels";
import type { ProjectRow } from "@/lib/agenda";
import type { Stage } from "@/lib/projects";

// The React Bits Folder draws with canvas and measures the DOM, so it only runs in the browser.
const Folder = dynamic(() => import("@/components/reactbits/Folder"), { ssr: false });

export const STAGE: Record<Stage, { label: string; chip: string; card: string; folder: string }> = {
    quote: { label: "Quote", chip: "bg-cantaloupe text-ink", card: "bg-card", folder: "#FF5C2E" },
    active: { label: "Active", chip: "bg-lavender text-ink", card: "bg-card", folder: "#8FE3B7" },
    delivered: { label: "Delivered", chip: "bg-ink text-on-dark", card: "bg-card", folder: "#EEE8D6" },
    paid: { label: "Paid", chip: "border border-ink/30 text-ink", card: "bg-card", folder: "#8AA39A" },
};

const dateLabel = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Eight small bars, one per part of the brief. Filled = settled. */
export function Segments({ settled, total }: { settled: number; total: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-2 w-7 rounded-full", i < settled ? "bg-ink-3" : "bg-ink/15")} />
      ))}
    </div>
  );
}

function dateLine(e: NonNullable<ProjectRow["next"]>) {
  const d = dateLabel(e.date);
  if (e.kind === "submit") return `Submit ${d}`;
  if (e.kind === "reply") return e.overdue ? "Follow up now" : `Reply due ${d}`;
  if (e.kind === "payment") return `${e.label} ${d}`;
  return `${e.label} · ${d}`;
}

export function FolderCard({ row }: { row: ProjectRow }) {
  const { project: p, analysis: a, next, openQuestions } = row;
  const r = a.evaluation.readiness;
  const [hover, setHover] = useState(false);
  const stage = STAGE[p.stage];
  // the papers that slide out of the folder: what is still open
  const papers = a.evaluation.nodes
    .filter((n) => n.state === "missing" && n.blocks)
    .slice(0, 3)
    .map((n) => ({ title: n.label }));

  return (
    <Link
      href={`/p/${p.id}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className={cn(
        "panel-cream group relative flex min-h-[11rem] flex-col gap-3 rounded-card border border-ink/15 p-5 pt-6 transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-ink/50",
        stage.card,
      )}
    >
      <div className="flex items-start gap-4">
        <div className="relative z-10 min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-display text-[1.375rem] leading-tight font-bold tracking-tight">{p.name}</h3>
            {p.sampleDay ? <DemoTag className="ml-auto" /> : null}
            <span className={cn("shrink-0 rounded-full px-3 py-1 text-[0.875rem] font-semibold", row.overdue ? "bg-watermelon text-ink" : stage.chip)}>
              {row.overdue ? "Overdue" : stage.label}
            </span>
          </div>
          <p className="truncate text-[1rem] text-mute">{p.clientName || "No client name"} · {TYPE_LABEL[p.projectType]}</p>
        </div>
      </div>
      {/* the folder is the centrepiece: hover it to fan out what is still open */}
      <div className="grid min-h-[11.875rem] flex-1 place-items-center">
        <div className="pointer-events-none relative">
            <Folder
              items={papers.length ? papers : [{ title: "All set" }]}
              color={stage.folder}
              paperColor="#FBF8EE"
              theme="light"
              size={0.9}
              open={hover}
              openOn="hover"
              zoomOnClick={false}
              draggable={false}
              peek={false}
              intro={false}
              closeOnOutsideClick={false}
            />
        </div>
      </div>
      <div className="mt-auto pt-2">
        <Segments settled={r.settled} total={r.total} />
      </div>
      <p className="text-[1rem]">
        {r.settled} of {r.total} settled
        {openQuestions ? <> · <b className="font-semibold text-ink">{openQuestions} open {openQuestions === 1 ? "question" : "questions"}</b></> : null}
      </p>
      <p className="flex items-center gap-2 text-[0.9375rem] text-mute">
        {next ? (
          <>
            {next.overdue ? <ClockIcon width={18} height={18} /> : <CalendarIcon width={18} height={18} />}
            {dateLine(next)}
          </>
        ) : (
          <>
            <CalendarIcon width={18} height={18} />
            No dates yet
          </>
        )}
      </p>
    </Link>
  );
}

export function NewTile({ empty = false }: { empty?: boolean }) {
  return (
    <Link
      href="/new"
      className={cn("grid place-items-center rounded-card border-2 border-dashed border-watermelon/60 bg-card/50 p-5 text-center text-[1.125rem] font-semibold text-mute transition-colors hover:border-watermelon hover:bg-card hover:text-ink", empty ? "min-h-[max(20rem,calc(100svh-20rem))]" : "min-h-[11rem]")}
    >
      <span>
      <span className="flex items-center justify-center gap-2">
        <span className="grid size-12 place-items-center rounded-full bg-watermelon"><PlusIcon width={24} height={24} /></span>
        New quote or project
      </span>
      {empty ? <span className="mt-3 block max-w-md text-[1rem] font-normal">Paste what a client sent, or try the bakery demo, to see your first project folder here.</span> : null}
      </span>
    </Link>
  );
}

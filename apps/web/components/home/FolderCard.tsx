"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { PlusIcon } from "@/components/ui/icons";
import { CalendarIcon, ClockIcon, FolderIcon } from "@/components/ui/icons";
import { DemoTag } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import { TYPE_LABEL } from "@/lib/labels";
import { usePhone } from "@/lib/useMedia";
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

/** Eight small bars, one per part of the brief. Filled = settled. `fluid` shrinks them to the space there is. */
export function Segments({ settled, total, fluid }: { settled: number; total: number; fluid?: boolean }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-2 rounded-full", fluid ? "max-w-7 flex-1" : "w-7", i < settled ? "bg-ink-3" : "bg-ink/15")} />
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
  const phone = usePhone();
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
        "panel-cream group relative flex flex-col gap-3 rounded-card border border-ink/15 p-4 transition-[transform,border-color] duration-200 hover:border-ink/50 md:p-5 md:hover:-translate-y-0.5",
        stage.card,
      )}
    >
      <div className="relative z-10 flex items-start gap-3">
        {/* phones: a small still folder in the stage colour. Wider screens get the moving one below. */}
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-btn border border-ink/15 text-ink md:hidden" style={{ backgroundColor: stage.folder }}>
          <FolderIcon width={24} height={24} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 title={p.name} className="line-clamp-2 min-w-0 break-words font-display text-[1.1875rem] leading-tight font-bold tracking-tight md:text-[1.375rem]">{p.name}</h3>
            {p.sampleDay ? <DemoTag className="ml-auto" /> : null}
            <span className={cn("shrink-0 rounded-full px-3 py-1 text-[0.875rem] font-semibold", row.overdue ? "bg-watermelon text-ink" : stage.chip)}>
              {row.overdue ? "Overdue" : stage.label}
            </span>
          </div>
          <p className="truncate text-[0.9375rem] text-mute md:text-[1rem]">{p.clientName || "No client name"} · {TYPE_LABEL[p.projectType]}</p>
        </div>
      </div>
      <div className="mt-auto flex items-end gap-5">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Segments settled={r.settled} total={r.total} fluid />
          <p className="text-[0.9375rem] md:text-[1rem]">
            {r.settled} of {r.total} settled
            {openQuestions ? <> · <b className="font-semibold text-ink">{openQuestions} open {openQuestions === 1 ? "question" : "questions"}</b></> : null}
          </p>
          <p className="flex items-center gap-2 text-[0.875rem] text-mute md:text-[0.9375rem]">
            {next?.overdue ? <ClockIcon width={18} height={18} /> : <CalendarIcon width={18} height={18} />}
            {next ? dateLine(next) : "No dates yet"}
          </p>
        </div>
        {/* hover the card to fan out what is still open */}
        {phone ? null : (
          <div className="pointer-events-none relative shrink-0 lg:mr-5">
            <Folder
              items={papers.length ? papers : [{ title: "All set" }]}
              color={stage.folder}
              paperColor="#FBF8EE"
              theme="light"
              size={0.5}
              open={hover}
              openOn="hover"
              zoomOnClick={false}
              draggable={false}
              peek={false}
              intro={false}
              closeOnOutsideClick={false}
            />
          </div>
        )}
      </div>
    </Link>
  );
}

export function NewTile({ empty = false }: { empty?: boolean }) {
  return (
    <Link
      href="/new"
      className={cn("grid place-items-center rounded-card border-2 border-dashed border-watermelon/60 bg-card/50 px-5 py-3 text-center text-[1rem] md:text-[1.125rem] font-semibold text-mute transition-colors hover:border-watermelon hover:bg-card hover:text-ink", empty ? "min-h-[12rem] md:min-h-[20rem]" : "min-h-16")}
    >
      <span>
      <span className="flex items-center justify-center gap-2">
        <span className="grid size-9 place-items-center rounded-full bg-watermelon md:size-11"><PlusIcon width={22} height={22} /></span>
        New quote or project
      </span>
      {empty ? <span className="mt-3 block max-w-md text-[1rem] font-normal">Paste what a client sent, or try the bakery demo, to see your first project folder here.</span> : null}
      </span>
    </Link>
  );
}

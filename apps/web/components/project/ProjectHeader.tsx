"use client";

import Link from "next/link";
import { ChevronRightIcon, FolderIcon } from "@/components/ui/icons";
import { Segments } from "@/components/home/FolderCard";
import type { Readiness } from "@/lib/engine";
import { TYPE_LABEL } from "@/lib/labels";
import { setProjectType, setStage, type Project, type Stage } from "@/lib/projects";
import { cn } from "@/lib/cn";

const STAGES: { id: Stage; label: string; on: string }[] = [
  { id: "quote", label: "Quote", on: "bg-cantaloupe" },
  { id: "active", label: "Active", on: "bg-lavender" },
  { id: "delivered", label: "Delivered", on: "bg-lavender" },
  { id: "paid", label: "Paid", on: "bg-ink text-on-dark" },
];

/** The card under the tabs: folder, name, client, stage bar and "n of 8 settled". */
export function ProjectHeader({ project, readiness, ms }: { project: Project; readiness: Readiness; ms: number }) {
  const at = STAGES.findIndex((s) => s.id === project.stage);
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 panel-cream rounded-card border border-line p-5 md:px-7">
      <div className="flex min-w-0 items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-btn bg-lavender text-ink">
          <FolderIcon width={30} height={30} />
        </span>
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mono-label">
            <Link href="/home" className="hover:underline">Home</Link>
          </nav>
          <h1 className="truncate font-display text-[1.75rem] leading-tight font-bold tracking-tight md:text-[2rem]">{project.name}</h1>
          <p className="flex flex-wrap items-center gap-x-2 text-[1rem] text-mute">
            <span>{project.clientName || "No client name"}{project.contact ? ` · ${project.contact}` : ""}</span>
            <span aria-hidden>·</span>
            <label>
              <span className="sr-only">Project type</span>
              <select
                value={project.projectType}
                onChange={(e) => setProjectType(project.id, e.target.value as Project["projectType"])}
                className="min-h-9 rounded-chip border border-ink/20 bg-card px-2 text-[0.9375rem] font-semibold text-ink"
              >
                <option value="informational">{TYPE_LABEL.informational}</option>
                <option value="ecommerce">{TYPE_LABEL.ecommerce}</option>
              </select>
            </label>
          </p>
        </div>
      </div>

      <ol aria-label="Project stage" className="flex flex-wrap items-center gap-1">
        {STAGES.map((s, i) => {
          const current = s.id === project.stage;
          return (
            <li key={s.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                onClick={() => setStage(project.id, s.id)}
                className={cn(
                  "min-h-10 rounded-chip px-3.5 text-[0.9375rem] font-semibold transition-colors",
                  current ? cn(s.on, "border border-ink/20 text-ink", s.id === "paid" && "text-on-dark") : i < at ? "bg-ink/10 text-ink" : "border border-dashed border-ink/35 text-mute hover:border-ink hover:text-ink",
                )}
              >
                {s.label}
              </button>
              {i < STAGES.length - 1 ? <ChevronRightIcon width={16} height={16} className="text-mute" /> : null}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col items-start gap-2 md:items-end">
        <p className="text-[1.0625rem] font-semibold">{readiness.settled} of {readiness.total} settled</p>
        <Segments settled={readiness.settled} total={readiness.total} />
        <p className="mono-label">read in {Math.max(1, Math.round(ms))} ms · no AI used</p>
      </div>
    </header>
  );
}

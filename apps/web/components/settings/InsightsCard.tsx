"use client";

import { useMemo } from "react";
import { Card, MonoLabel } from "@/components/ui/Card";
import { mergeInsights, vagueInsights } from "@/lib/engine";
import { cn } from "@/lib/cn";
import { useProjects } from "@/lib/projects";
import { analyseProject } from "@/lib/useAnalysis";

const TONE: Record<string, string> = { style: "bg-lavender", time: "bg-cantaloupe", quantity: "bg-lemon", quality: "bg-watermelon", reference: "bg-white" };

/** Which vague words cost you the most questions, across every project in this browser. */
export function InsightsCard() {
  const projects = useProjects();
  const rows = useMemo(
    () => mergeInsights((projects ?? []).map((p) => vagueInsights(analyseProject(p).analysis.evaluation))),
    [projects],
  );
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card tone="lemon" className="flex flex-col gap-4">
      <MonoLabel tone="lemon">Insights</MonoLabel>
      <p className="max-w-2xl text-[0.9375rem]">
        The words that held points open the most, across {projects?.length ?? 0} {projects?.length === 1 ? "project" : "projects"}. If &ldquo;modern&rdquo; tops this list, ask for an example link in your very first message.
      </p>
      {rows.length === 0 ? (
        <p className="text-[0.9375rem] text-mute">Nothing yet. Words show up here once a client uses them and the point is still unclear.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.slice(0, 8).map((r) => (
            <li key={r.term} className="rounded-btn bg-white/70 p-3">
              <div className="flex items-center gap-2">
                <span className="text-[1rem] font-semibold">{r.term}</span>
                <span className="font-mono text-[0.875rem] font-semibold">×{r.count}</span>
                <span className={cn("ml-auto rounded-chip px-2 py-0.5 font-mono text-[0.875rem] font-semibold tracking-[0.06em] uppercase", TONE[r.category])}>{r.category}</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-ink/10" aria-hidden>
                <div className="h-2 rounded-full bg-ink" style={{ width: `${(100 * r.count) / max}%` }} />
              </div>
              <p className="mt-2 text-[0.875rem] text-mute">{r.fix}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

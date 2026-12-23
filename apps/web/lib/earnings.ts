import { earnings, type Analysis, type EarnProject, type Earnings, type QuoteSettings } from "@/lib/engine";
import { quoteFor } from "@/lib/money";
import type { Project } from "@/lib/projects";
import { analyseProject } from "@/lib/useAnalysis";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * What each project is worth in money. A quote only counts as "waiting on a reply" once you marked it sent;
 * an accepted quote keeps the total it had when it was accepted.
 */
export function earnProjects(projects: Project[], settings: QuoteSettings, today: Date, analysisById?: Map<string, Analysis>): EarnProject[] {
  return projects.map((p) => {
    const total =
      p.quote?.acceptedTotal ??
      (p.quote?.sentAt ? quoteFor(p, analysisById?.get(p.id) ?? analyseProject(p).analysis, settings, today).total : 0);
    return { id: p.id, name: p.name, clientName: p.clientName, stage: p.stage, total, milestones: p.plan ?? [] };
  });
}

export function earningsFor(projects: Project[], settings: QuoteSettings, today: Date, analysisById?: Map<string, Analysis>): Earnings {
  return earnings(earnProjects(projects, settings, today, analysisById), iso(today));
}

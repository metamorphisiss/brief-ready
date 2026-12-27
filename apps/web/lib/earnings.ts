import { earnings, planTotals, stuckPoints, type Analysis, type EarnProject, type Earnings, type NodeResult, type QuoteSettings } from "@/lib/engine";
import { agreedExtras } from "@/lib/extras";
import { quoteFor } from "@/lib/money";
import type { Project } from "@/lib/projects";
import { analyseProject } from "@/lib/useAnalysis";

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * What each project is worth in money. A quote only counts as "waiting on a reply" once you marked it sent;
 * an accepted quote keeps the total it had when it was accepted.
 */
export function earnProjects(projects: Project[], settings: QuoteSettings, today: Date, analysisById?: Map<string, Analysis>): EarnProject[] {
  return projects.map((p) => {
    const total =
      (p.quote?.acceptedTotal !== undefined ? p.quote.acceptedTotal + agreedExtras(p) : undefined) ??
      (p.quote?.sentAt ? quoteFor(p, analysisById?.get(p.id) ?? analyseProject(p).analysis, settings, today).total : 0);
    return { id: p.id, name: p.name, clientName: p.clientName, stage: p.stage, total, milestones: p.plan ?? [] };
  });
}

export function earningsFor(projects: Project[], settings: QuoteSettings, today: Date, analysisById?: Map<string, Analysis>): Earnings {
  return earnings(earnProjects(projects, settings, today, analysisById), iso(today));
}

export interface StuckProject {
  project: Project;
  /** Everything still unpaid on it. */
  amount: number;
  points: NodeResult[];
}

/** Unpaid money on projects where something that decides the payment was never settled. Most money first. */
export function stuckProjects(projects: Project[]): StuckProject[] {
  return projects
    .map((project) => ({ project, amount: planTotals(project.plan ?? [], "").outstanding }))
    .filter((x) => x.amount > 0) // reading a project is the slow part, so only those that are owed something
    .map((x) => ({ ...x, points: stuckPoints(analyseProject(x.project).analysis.evaluation, x.project.stage) }))
    .filter((x) => x.points.length > 0)
    .sort((a, b) => b.amount - a.amount);
}

"use client";

import { useMemo } from "react";
import { analyseMany, applyProviderOutput, buildHistory, prepareAiCheck, type Analysis, type ValidationNote } from "@/lib/engine";
import { hashOf } from "@/lib/ai/client";
import type { Project } from "@/lib/projects";

export interface AiState {
  /** none: never checked · fresh: applied · stale: the paste changed since the check */
  status: "none" | "fresh" | "stale";
  provider?: { id: string; label: string; model: string };
  at?: string;
  /** Points whose state changed because of the AI. */
  changed: string[];
  notes: ValidationNote[];
  /** Number of points the rules left open (what an AI check would look at). */
  open: number;
}

type Input = Pick<Project, "pastes" | "roles" | "projectType" | "ai"> & { clientName?: string };

/** Rules-only analysis of every paste, then the stored AI answer if it still matches. Pure and fast; no network. */
export function analyseProject(project: Input): { analysis: Analysis; rules: Analysis; ai: AiState; ms: number } {
  const t0 = performance.now();
  const ref = new Date(project.pastes[0]?.at ?? 0); // "next Friday" means what it meant the day it was pasted
  const rules = analyseMany(
    project.pastes.map((p) => ({ text: p.text, sourceType: p.sourceType, restore: p.restore })),
    { roles: project.roles, projectType: project.projectType, now: ref },
  );
  const ctx = { clientName: project.clientName, ref };
  const prep = prepareAiCheck(rules, ctx);
  const ai: AiState = { status: "none", changed: [], notes: [], open: prep.ok ? prep.prepared.open : 0 };
  let analysis = rules;
  if (project.ai && prep.ok) {
    if (hashOf(prep.prepared.cacheInput) === project.ai.hash) {
      const applied = applyProviderOutput(rules, ctx, prep.prepared, project.ai.output);
      if (applied) {
        analysis = { ...rules, evaluation: applied.evaluation, extraction: applied.extraction };
        Object.assign(ai, { status: "fresh", provider: project.ai.provider, at: project.ai.at, changed: applied.changed, notes: applied.notes });
      }
    } else {
      Object.assign(ai, { status: "stale", provider: project.ai.provider, at: project.ai.at });
    }
  }
  return { analysis, rules, ai, ms: performance.now() - t0 };
}

export function useAnalysis(project: Project) {
  return useMemo(
    () => analyseProject(project),
    // only what the analysis reads; overrides, drafts and stage do not change it
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.pastes, project.roles, project.projectType, project.ai, project.clientName],
  );
}

/** Versions and what changed, derived from the stored pastes (see engine `buildHistory`). */
export function useHistory(project: Project) {
  return useMemo(() => {
    const ref = new Date(project.pastes[0]?.at ?? 0);
    return buildHistory(
      project.pastes.map((p) => ({ text: p.text, sourceType: p.sourceType, restore: p.restore })),
      { roles: project.roles, projectType: project.projectType, now: ref },
    );
  }, [project.pastes, project.roles, project.projectType]);
}

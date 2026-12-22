import type { Evaluation } from "./tree/evaluate";
import type { VagueCategory } from "./types";

export interface InsightRow {
  term: string;
  category: VagueCategory;
  count: number;
  /** Points that stayed Unclear because of this word. */
  nodes: { id: string; label: string }[];
  /** One-click question that replaces the vague word with a choice. */
  fix: string;
}

/**
 * Which vague words are holding points open. Counted from the points that are still Unclear, so a word the client
 * later cleared up (a date replaced "ASAP") stops counting. Ranked by count, then alphabetically.
 */
export function vagueInsights(evaluation: Evaluation): InsightRow[] {
  const rows = new Map<string, InsightRow>();
  for (const n of evaluation.nodes) {
    if (n.state !== "unclear") continue;
    for (const h of n.vagueHits) {
      const row = rows.get(h.term) ?? { term: h.term, category: h.category, count: 0, nodes: [], fix: h.fix };
      row.count++;
      if (!row.nodes.some((x) => x.id === n.id)) row.nodes.push({ id: n.id, label: n.label });
      rows.set(h.term, row);
    }
  }
  return rank([...rows.values()]);
}

/** The same ranking across several projects. */
export function mergeInsights(lists: InsightRow[][]): InsightRow[] {
  const rows = new Map<string, InsightRow>();
  for (const list of lists) {
    for (const r of list) {
      const row = rows.get(r.term) ?? { ...r, count: 0, nodes: [] };
      row.count += r.count;
      for (const n of r.nodes) if (!row.nodes.some((x) => x.label === n.label)) row.nodes.push(n);
      rows.set(r.term, row);
    }
  }
  return rank([...rows.values()]);
}

const rank = (rows: InsightRow[]) => rows.sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));

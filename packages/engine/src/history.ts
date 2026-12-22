import { analyseMany, type AnalyseOptions, type PasteInput } from "./analyse";
import type { Evaluation, NodeResult } from "./tree/evaluate";
import type { Topic } from "./tree/types";

export type HistoryTag = "new" | "changed" | "conflict" | "removed";

export interface HistoryEntry {
  /** Stable id: `${version}:${nodeId}`. */
  key: string;
  version: number;
  nodeId: string;
  label: string;
  topic: Topic;
  tag: HistoryTag;
  beforeState?: NodeResult["state"];
  afterState: NodeResult["state"];
  beforeValue?: string;
  afterValue?: string;
  /** The client's words on each side, literal slices of the originals. */
  beforeQuote?: string;
  afterQuote?: string;
}

export interface VersionSummary {
  version: number;
  /** Index into the project's pastes. */
  pasteIndex: number;
  counts: Record<HistoryTag, number>;
  settled: number;
  total: number;
}

export interface History {
  versions: VersionSummary[];
  entries: HistoryEntry[];
}

const norm = (v?: string) => (v ?? "").trim().toLowerCase();

/** What happened to one point between two evaluations, or null if nothing a person would care about. */
export function diffNode(before: NodeResult | undefined, after: NodeResult): { tag: HistoryTag } | null {
  const from = before?.state ?? "missing";
  const to = after.state;
  if (from === "missing") return to === "missing" ? null : { tag: "new" };
  if (to === "missing") return { tag: "removed" };
  if (from === "confirmed" && to === "ruled_out") return { tag: "removed" };
  if (from === "confirmed" && to === "confirmed") {
    const a = norm(before?.value);
    const b = norm(after.value);
    return a && b && a !== b ? { tag: "conflict" } : null;
  }
  return from !== to ? { tag: "changed" } : null;
}

function entryFor(version: number, before: NodeResult | undefined, after: NodeResult, tag: HistoryTag): HistoryEntry {
  return {
    key: `${version}:${after.id}`,
    version,
    nodeId: after.id,
    label: after.label,
    topic: after.topic,
    tag,
    beforeState: before?.state,
    afterState: after.state,
    beforeValue: before?.value,
    afterValue: after.value,
    beforeQuote: before?.evidence?.quote,
    afterQuote: after.evidence?.quote,
  };
}

/** Diff two evaluations of the same project. `prev` is null for the first version. */
export function diffEvaluations(prev: Evaluation | null, next: Evaluation, version: number): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const n of next.nodes) {
    const b = prev?.byId[n.id];
    const d = diffNode(b, n);
    if (d) out.push(entryFor(version, b, n, d.tag));
  }
  return out;
}

/**
 * Every paste is a version (v1, v2, …). History is derived from the stored pastes, so it can never drift from them:
 * version n is the rules-only reading of pastes 1..n, compared with version n-1.
 */
export function buildHistory(pastes: PasteInput[], opts: AnalyseOptions = {}): History {
  const versions: VersionSummary[] = [];
  const entries: HistoryEntry[] = [];
  let prev: Evaluation | null = null;
  pastes.forEach((_, i) => {
    const ev = analyseMany(pastes.slice(0, i + 1), opts).evaluation;
    const es = diffEvaluations(prev, ev, i + 1);
    const counts: Record<HistoryTag, number> = { new: 0, changed: 0, conflict: 0, removed: 0 };
    for (const e of es) counts[e.tag]++;
    versions.push({ version: i + 1, pasteIndex: i, counts, settled: ev.readiness.settled, total: ev.readiness.total });
    entries.push(...es);
    prev = ev;
  });
  return { versions, entries };
}

/** Earlier wording of one point, oldest first, for the version dropdown ("v1 'ASAP' → v2 '15 Jan'"). */
export function wordingOf(history: History, nodeId: string): { version: number; tag: HistoryTag; quote?: string; value?: string }[] {
  return history.entries
    .filter((e) => e.nodeId === nodeId)
    .map((e) => ({ version: e.version, tag: e.tag, quote: e.afterQuote, value: e.afterValue }));
}

"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { vagueInsights, type Analysis, type HistoryEntry, type HistoryTag } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import { formatValue } from "@/lib/engine";
import { resolveConflict, type Project } from "@/lib/projects";
import { useHistory } from "@/lib/useAnalysis";

export const TAG_STYLE: Record<HistoryTag, { label: string; chip: string; card: string }> = {
  new: { label: "New", chip: "bg-lavender text-ink", card: "border-ink/15 bg-white/70" },
  changed: { label: "Changed", chip: "bg-cantaloupe text-ink", card: "border-ink/15 bg-white/70" },
  conflict: { label: "Conflict", chip: "bg-watermelon text-ink", card: "border-watermelon bg-watermelon/10" },
  removed: { label: "Removed", chip: "border border-ink/30 bg-transparent text-mute line-through", card: "border-ink/15 bg-white/50" },
};

const CATEGORY_TONE: Record<string, string> = {
  style: "bg-lavender", time: "bg-cantaloupe", quantity: "bg-lemon", quality: "bg-watermelon", reference: "bg-white",
};

const when = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

function Side({ title, value, quote, state }: { title: string; value?: string; quote?: string; state?: string }) {
  return (
    <div className="min-w-0 flex-1 rounded-btn bg-ink/[0.04] p-3">
      <p className="font-mono text-[0.875rem] font-semibold tracking-[0.08em] uppercase text-mute">{title}</p>
      {value ? <p className="mt-1 text-[1rem] font-semibold">{formatValue(value)}</p> : null}
      {quote ? <p className="mt-1 text-[0.9375rem]">&ldquo;{quote}&rdquo;</p> : <p className="mt-1 text-[0.9375rem] text-mute">{state ? `Not settled (${state.replace("_", " ")})` : "Not mentioned"}</p>}
    </div>
  );
}

function Entry({ e, resolved, onResolve }: { e: HistoryEntry; resolved: boolean; onResolve: () => void }) {
  const s = TAG_STYLE[e.tag];
  return (
    <li className={cn("rounded-card border p-4", s.card)}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded-chip px-2.5 py-0.5 font-mono text-[0.875rem] font-semibold tracking-[0.06em] uppercase", s.chip)}>{s.label}</span>
        <span className="text-[1rem] font-semibold">{e.label}</span>
        <span className="text-[0.875rem] text-mute">{e.topic}</span>
      </div>
      {e.tag === "new" ? (
        <div className="mt-3"><Side title="Found" value={e.afterValue} quote={e.afterQuote} /></div>
      ) : (
        <div className="mt-3 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <Side title="Before" value={e.beforeValue} quote={e.beforeQuote} state={e.beforeState} />
          <span aria-hidden className="self-center font-mono text-xl">→</span>
          <Side title="After" value={e.afterValue} quote={e.afterQuote} state={e.afterState} />
        </div>
      )}
      {e.tag === "conflict" ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-[0.9375rem]">{resolved ? "You settled this one. The newer answer stands." : "The client gave two different answers. Check with them, then mark it settled."}</p>
          <Button variant="outline" size="sm" onClick={onResolve}>{resolved ? "Reopen" : "Mark settled"}</Button>
        </div>
      ) : null}
    </li>
  );
}

/** Versions and what changed (7.9), plus the vague words holding points open (7.10). */
export function HistoryTab({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const history = useHistory(project);
  const [tag, setTag] = useState<HistoryTag | "all">("all");
  const [topic, setTopic] = useState<string>("all");
  const insights = useMemo(() => vagueInsights(analysis.evaluation), [analysis]);
  const max = Math.max(1, ...insights.map((r) => r.count));
  const resolved = new Set(project.resolved ?? []);

  const topics = [...new Set(history.entries.map((e) => e.topic))];
  const shown = history.entries.filter((e) => (tag === "all" || e.tag === tag) && (topic === "all" || e.topic === topic));
  const versions = [...history.versions].reverse();

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[62fr_38fr]">
      <div className="flex flex-col gap-6">
        <Card tone="plain" className="flex flex-wrap items-center gap-3">
          <MonoLabel tone="cantaloupe">What changed</MonoLabel>
          <div role="group" aria-label="Filter by tag" className="flex flex-wrap gap-2">
            {(["all", "new", "changed", "conflict", "removed"] as const).map((t) => (
              <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}
                className={cn("min-h-11 rounded-chip border px-3 text-[0.875rem] font-semibold", tag === t ? "border-ink bg-ink text-on-dark" : "border-ink/25 hover:bg-ink/5")}>
                {t === "all" ? "All" : TAG_STYLE[t].label}
              </button>
            ))}
          </div>
          <select aria-label="Filter by topic" value={topic} onChange={(e) => setTopic(e.target.value)} className="min-h-11 rounded-btn border border-ink/25 bg-white/70 px-3 text-[0.875rem]">
            <option value="all">All topics</option>
            {topics.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Card>

        {versions.map((v) => {
          const paste = project.pastes[v.pasteIndex];
          const es = shown.filter((e) => e.version === v.version);
          const bits = (["new", "changed", "conflict", "removed"] as const).filter((t) => v.counts[t]).map((t) => `${v.counts[t]} ${TAG_STYLE[t].label.toLowerCase()}`);
          return (
            <section key={v.version} aria-label={`Version ${v.version}`}>
              <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-display text-2xl font-bold tracking-tight">v{v.version}</h2>
                <span className="text-[0.9375rem] text-mute">
                  {when(paste?.at)} · {paste?.source === "client_link" ? "Client answered on the link" : v.version === 1 ? "First paste" : "Pasted reply"} · {bits.length ? bits.join(", ") : "no changes"} · {v.settled} of {v.total} ready
                </span>
              </div>
              {es.length ? (
                <ul className="flex flex-col gap-3">
                  {es.map((e) => <Entry key={e.key} e={e} resolved={resolved.has(e.key)} onResolve={() => resolveConflict(project.id, e.key, !resolved.has(e.key))} />)}
                </ul>
              ) : (
                <p className="rounded-card border border-dashed border-ink/25 p-4 text-[0.9375rem] text-mute">{tag === "all" && topic === "all" ? "Nothing changed in this version." : "Nothing in this version matches the filter."}</p>
              )}
            </section>
          );
        })}
      </div>

      <Card tone="lemon" className="flex flex-col gap-4">
        <MonoLabel tone="lemon">Vague words</MonoLabel>
        {insights.length === 0 ? (
          <p className="text-[0.9375rem]">No vague words are holding anything open. Every unclear point has a specific wording.</p>
        ) : (
          <>
            <p className="text-[0.9375rem]">These words are the reason points are still Unclear. Each has a ready question that swaps the word for a choice.</p>
            <ul className="flex flex-col gap-3">
              {insights.map((r) => (
                <li key={r.term} className="rounded-btn bg-white/70 p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[1rem] font-semibold">{r.term}</span>
                    <span className="font-mono text-[0.875rem] font-semibold">×{r.count}</span>
                    <span className={cn("ml-auto rounded-chip px-2 py-0.5 font-mono text-[0.875rem] font-semibold tracking-[0.06em] uppercase", CATEGORY_TONE[r.category])}>{r.category}</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-ink/10" aria-hidden>
                    <div className="h-2 rounded-full bg-ink" style={{ width: `${(100 * r.count) / max}%` }} />
                  </div>
                  <p className="mt-2 text-[0.875rem] text-mute">Holding open: {r.nodes.map((n) => n.label).join(", ")}</p>
                  <p className="mt-2 text-[0.9375rem]">{r.fix}</p>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => void copyText(r.fix).then((ok) => toast(ok ? "Question copied" : "Could not copy."))}>Copy question</Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

"use client";

import { Fragment, useEffect, useMemo, useRef } from "react";
import { Card, MonoLabel } from "@/components/ui/Card";
import type { Analysis, NodeResult } from "@/lib/engine";
import { SOURCE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";

interface Seg {
  start: number;
  end: number;
  strong?: { state: NodeResult["state"]; n: number };
  nodes: string[];
  vague?: string;
  dropped?: boolean;
}

const CIRCLED = ["①", "②", "③", "④", "⑤", "⑥"];

/** Paint the original paste: highlights for the selected point, faint underlines for every quote, noise dimmed. */
function paint(a: Analysis, selected: NodeResult | null, from: number, to: number): Seg[] {
  const cuts = new Set<number>([from, to]);
  const add = (s: number, e: number) => {
    if (s > from && s < to) cuts.add(s);
    if (e > from && e < to) cuts.add(e);
  };
  const quotes: { start: number; end: number; id: string }[] = [];
  for (const n of a.evaluation.nodes) for (const ev of n.evidences) quotes.push({ start: ev.start, end: ev.end, id: n.id });
  const vague = new Map<number, { start: number; end: number; fix: string }>();
  for (const n of a.evaluation.nodes) for (const h of n.vagueHits) vague.set(h.start, { start: h.start, end: h.end, fix: h.fix });
  for (const q of quotes) add(q.start, q.end);
  for (const v of vague.values()) add(v.start, v.end);
  for (const d of a.clean.dropped) add(d.source.start, d.source.end);

  const points = [...cuts].sort((x, y) => x - y);
  const segs: Seg[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (end <= start) continue;
    const seg: Seg = { start, end, nodes: [] };
    for (const q of quotes) if (q.start <= start && q.end >= end) seg.nodes.push(q.id);
    if (selected) {
      const idx = selected.evidences.findIndex((e) => e.start <= start && e.end >= end);
      if (idx >= 0) seg.strong = { state: selected.state, n: idx };
    }
    for (const v of vague.values()) if (v.start <= start && v.end >= end) seg.vague = v.fix;
    if (a.clean.dropped.some((d) => d.source.start <= start && d.source.end >= end)) seg.dropped = true;
    segs.push(seg);
  }
  return segs;
}

export function OriginalCard({
  analysis,
  selected,
  onSelect,
}: {
  analysis: Analysis;
  selected: NodeResult | null;
  onSelect: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);

  // Scroll the first highlighted quote into view inside the card (not the whole page).
  useEffect(() => {
    const c = box.current;
    if (!c || !selected) return;
    const el = c.querySelector<HTMLElement>("[data-strong='true']");
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    c.scrollTo({ top: Math.max(0, el.offsetTop - c.clientHeight / 3), behavior: reduce ? "auto" : "smooth" });
  }, [selected]);

  const blocks = useMemo(
    () =>
      analysis.pastes.map((p) => ({
        p,
        segs: paint(analysis, selected, p.start, p.end),
      })),
    [analysis, selected],
  );

  return (
    <Card className="p-0">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <MonoLabel tone="cantaloupe">Original message</MonoLabel>
        <span className="mono-label">exact words, never changed</span>
      </div>
      {selected ? (
        <p className="border-b border-line bg-white/50 px-5 py-2 text-[0.9375rem]" aria-live="polite">
          Showing the words behind: <b>{selected.label}</b>
          {selected.evidences.length === 0 ? " (nothing in the text yet)" : ""}
        </p>
      ) : null}
      <div ref={box} className="relative max-h-[32.5rem] overflow-auto px-5 py-4">
        {blocks.map(({ p, segs }) => (
          <section key={p.index} className={cn(p.index > 0 && "mt-5 border-t border-dashed border-ink/20 pt-4")}>
            <h3 className="mono-label mb-2">
              {analysis.pastes.length > 1 ? `Paste ${p.index + 1} · ` : ""}
              {SOURCE_LABEL[p.sourceType]}
            </h3>
            <p className="font-sans text-[1.1875rem] leading-[1.6] whitespace-pre-wrap">
              {segs.map((s) => {
                const text = analysis.original.slice(s.start, s.end);
                const strong = s.strong;
                const cls = cn(
                  s.dropped && "text-mute/60",
                  s.vague && "underline decoration-dotted decoration-ink/50 underline-offset-4",
                  s.nodes.length > 0 && !strong && "cursor-pointer border-b border-ink/25 hover:bg-lavender/20",
                  strong?.state === "confirmed" && "rounded-sm bg-lavender px-0.5",
                  strong?.state === "unclear" && "rounded-sm bg-lemon px-0.5",
                  strong?.state === "ruled_out" && "rounded-sm border-b-2 border-dashed border-ink px-0.5",
                );
                if (!s.dropped && !s.vague && s.nodes.length === 0 && !strong) return <Fragment key={s.start}>{text}</Fragment>;
                const num = strong && selected && selected.evidences.length > 1 ? <sup className="ml-0.5 font-semibold">{CIRCLED[strong.n] ?? strong.n + 1}</sup> : null;
                return (
                  <Fragment key={s.start}>
                    <span
                      className={cls}
                      data-strong={strong ? "true" : undefined}
                      title={s.vague ? `Vague. Ask: ${s.vague}` : s.dropped ? "Left out as noise" : undefined}
                      onClick={s.nodes.length && !strong ? () => onSelect(s.nodes[0]) : undefined}
                    >
                      {text}
                    </span>
                    {num}
                  </Fragment>
                );
              })}
            </p>
          </section>
        ))}
      </div>
      <p className="border-t border-line px-5 py-3 text-[0.875rem] text-mute">
        <span className="rounded-sm bg-lavender px-1">Confirmed</span>{" "}
        <span className="rounded-sm bg-lemon px-1">Unclear</span>{" "}
        <span className="border-b-2 border-dashed border-ink px-1">Not applicable</span>{" "}
        <span className="underline decoration-dotted underline-offset-4">vague word</span>{" "}
        <span className="text-mute/60">left out</span>
      </p>
    </Card>
  );
}

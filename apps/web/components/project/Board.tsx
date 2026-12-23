"use client";

import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { boardMessage, itemName, LAYOUTS, PALETTES } from "@/lib/board";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import { setBoard, type BoardItem, type BoardReaction, type Project } from "@/lib/projects";

/** A tiny wireframe, drawn in SVG. */
export function Wireframe({ kind }: { kind: string }) {
  const ink = "var(--ink)";
  const soft = "color-mix(in srgb, var(--ink) 22%, transparent)";
  const bar = (x: number, y: number, w: number, h = 6) => <rect x={x} y={y} width={w} height={h} rx={3} fill={soft} />;
  return (
    <svg viewBox="0 0 120 80" className="h-24 w-full rounded-btn border border-line bg-white" role="img" aria-label={`${kind} layout sketch`}>
      <rect x="6" y="6" width="108" height="8" rx="3" fill={ink} opacity=".85" />
      {kind === "menu-first" ? (
        <>
          {[0, 1, 2, 3, 4].map((i) => <g key={i}>{bar(10, 22 + i * 11, 70)}{bar(90, 22 + i * 11, 20)}</g>)}
        </>
      ) : kind === "photo-split" ? (
        <>
          <rect x="6" y="20" width="54" height="54" rx="4" fill={soft} />
          {bar(68, 26, 44, 8)}
          {bar(68, 40, 40)}
          {bar(68, 50, 34)}
          <rect x="68" y="62" width="26" height="10" rx="5" fill={ink} opacity=".85" />
        </>
      ) : kind === "hero-centre" ? (
        <>
          {bar(30, 26, 60, 9)}
          {bar(40, 40, 40)}
          <rect x="48" y="50" width="24" height="9" rx="4" fill={ink} opacity=".85" />
          {[0, 1, 2].map((i) => <rect key={i} x={10 + i * 37} y="64" width="32" height="12" rx="3" fill={soft} />)}
        </>
      ) : kind === "card-grid" ? (
        <>
          {[0, 1, 2].map((c) => [0, 1].map((r) => <rect key={`${c}-${r}`} x={8 + c * 37} y={20 + r * 30} width="33" height="26" rx="4" fill={soft} />))}
        </>
      ) : kind === "story" ? (
        <>
          <rect x="6" y="20" width="108" height="14" rx="3" fill={soft} />
          {bar(10, 40, 50)}{bar(10, 50, 44)}
          <rect x="70" y="40" width="40" height="14" rx="3" fill={soft} />
          <rect x="10" y="60" width="40" height="14" rx="3" fill={soft} />
          {bar(60, 62, 48)}{bar(60, 72, 40)}
        </>
      ) : (
        <>
          {[0, 1, 2, 3].map((i) => <g key={i}><rect x="6" y={20 + i * 14} width="108" height="11" rx="3" fill={soft} opacity={1 - i * 0.18} />{bar(12, 23 + i * 14, 40)}</g>)}
        </>
      )}
    </svg>
  );
}

const REACTIONS: { id: BoardReaction; label: string }[] = [
  { id: "liked", label: "Liked" },
  { id: "unsure", label: "Not sure" },
  { id: "no", label: "No" },
];

/** Layouts and palettes to show the client. You record how they reacted; the Look card reads it back. */
export function Board({ project }: { project: Project }) {
  const { toast } = useToast();
  const board = project.board ?? [];
  const save = (next: BoardItem[]) => setBoard(project.id, next);
  const has = (kind: BoardItem["kind"], ref: string) => board.some((b) => b.kind === kind && b.ref === ref);
  const add = (kind: BoardItem["kind"], ref: string) => save([...board, { id: crypto.randomUUID(), kind, ref, reaction: "none" }]);

  async function copy() {
    const ok = await copyText(boardMessage(board));
    toast(ok ? "Copied. Paste it to your client." : "Could not copy.");
  }

  return (
    <Card tone="cantaloupe" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonoLabel tone="cantaloupe">Inspiration board</MonoLabel>
        {board.length ? <Button variant="outline" size="sm" onClick={copy}>Copy as a message</Button> : null}
      </div>

      {board.length === 0 ? (
        <p className="text-[1rem]">Pick a few layouts and palettes below. Send them to the client, then note which ones they liked. It shows on the Look card.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {board.map((b) => (
            <li key={b.id} className="flex flex-col gap-2 rounded-btn border border-ink/15 bg-white/70 p-3">
              {b.kind === "layout" ? (
                <Wireframe kind={b.ref} />
              ) : (
                <div className="flex h-24 overflow-hidden rounded-btn border border-line" role="img" aria-label={`${itemName(b)} colours`}>
                  {PALETTES.find((p) => p.id === b.ref)?.colors.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
                </div>
              )}
              <p className="font-semibold">{itemName(b)}</p>
              <div role="group" aria-label={`Reaction to ${itemName(b)}`} className="flex flex-wrap gap-1.5">
                {REACTIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={b.reaction === r.id}
                    onClick={() => save(board.map((x) => (x.id === b.id ? { ...x, reaction: x.reaction === r.id ? "none" : r.id } : x)))}
                    className={cn("min-h-9 rounded-chip px-3 text-[0.875rem] font-semibold", b.reaction === r.id ? (r.id === "liked" ? "bg-lavender text-ink" : r.id === "no" ? "bg-watermelon text-ink" : "bg-lemon text-ink") : "border border-ink/25 hover:border-ink")}
                  >
                    {r.label}
                  </button>
                ))}
                <button type="button" onClick={() => save(board.filter((x) => x.id !== b.id))} className="ml-auto min-h-9 px-2 text-[0.875rem] font-semibold text-mute underline underline-offset-4 hover:text-ink">Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <details className="rounded-btn border border-ink/15 bg-white/50 p-3">
        <summary className="min-h-9 cursor-pointer text-[0.9375rem] font-semibold">Add layouts and palettes</summary>
        <p className="mono-label mt-3">Layouts</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {LAYOUTS.map((l) => (
            <button key={l.id} type="button" disabled={has("layout", l.id)} onClick={() => add("layout", l.id)} className="min-h-10 rounded-chip border border-ink/25 px-3 text-[0.9375rem] font-semibold enabled:hover:border-ink disabled:opacity-40">
              {l.name}
            </button>
          ))}
        </div>
        <p className="mono-label mt-4">Palettes</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PALETTES.map((p) => (
            <button key={p.id} type="button" disabled={has("palette", p.id)} onClick={() => add("palette", p.id)} className="inline-flex min-h-10 items-center gap-2 rounded-chip border border-ink/25 px-3 text-[0.9375rem] font-semibold enabled:hover:border-ink disabled:opacity-40">
              <span className="flex overflow-hidden rounded-sm">{p.colors.map((c) => <i key={c} className="h-4 w-3" style={{ background: c }} />)}</span>
              {p.name}
            </button>
          ))}
        </div>
      </details>
    </Card>
  );
}

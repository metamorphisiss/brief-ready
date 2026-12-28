"use client";

import { useState } from "react";
import { Card, MonoLabel, type Tone } from "@/components/ui/Card";
import { ChevronDownIcon } from "@/components/ui/icons";
import { Chip, statusWord } from "@/components/ui/Chip";
import { Section } from "@/components/ui/Section";
import { formatValue, saidWords, type Analysis, type NodeResult } from "@/lib/engine";
import { cn } from "@/lib/cn";
import { proofOf, summaryOf } from "@/lib/proof";
import { AiTag, usePulse } from "./aiContext";

const stateToChip = (s: NodeResult["state"]) => s;

const UnsureTag = ({ n }: { n: NodeResult }) =>
  n.unsure ? <span className="rounded-chip bg-watermelon px-2 py-0.5 text-[0.875rem] font-semibold text-ink">Not sure</span> : null;

/** What the client actually said, or what is still needed. */
function Answer({ n }: { n: NodeResult }) {
  if (n.state === "confirmed") return <span className="font-semibold">{n.value ? formatValue(n.value) : `“${saidWords(n)}”`}</span>;
  if (n.state === "ruled_out") return <span className="font-semibold">Not needed</span>;
  if (n.state === "unclear") return <span className="text-mute">“{n.evidence?.quote}”</span>;
  return <span className="text-mute">Not mentioned yet</span>;
}

function Settle({ n }: { n: NodeResult }) {
  if (n.state === "confirmed" || n.state === "ruled_out") return null;
  return (
    <p className="mt-1 text-[0.9375rem] text-mute">
      <b className="text-ink">To settle:</b> {n.ask.short}
    </p>
  );
}

const rowClass = (on: boolean, pulse = "") =>
  cn("-mx-3 rounded-btn border p-3 text-left transition-colors", on ? "border-ink bg-white/80" : "border-transparent hover:border-ink/30 hover:bg-white/40", pulse);

const valueClass = (n: NodeResult) =>
  n.state === "missing" ? "mt-1 text-[1.0625rem] font-medium text-mute" : "mt-1 font-display text-[1.375rem] leading-tight font-bold tracking-tight";

function SummaryRow({ n, on, onSelect }: { n: NodeResult; on: boolean; onSelect: (id: string) => void }) {
  const pulse = usePulse(n.id);
  return (
    <button type="button" onClick={() => onSelect(n.id)} aria-pressed={on} className={cn(rowClass(on, pulse), "flex flex-1 flex-col")}>
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <span className="text-[0.9375rem] font-semibold">{n.label}</span>
        <span className="flex items-center gap-1.5">
          <AiTag n={n} />
          <UnsureTag n={n} />
          <Chip status={stateToChip(n.state)} />
        </span>
      </div>
      <div className={valueClass(n)}>
        <Answer n={n} />
      </div>
      {n.note && n.state !== "confirmed" && n.state !== "missing" ? <p className="mt-1 text-[0.875rem] text-mute">{n.note}</p> : null}
      <div className="mt-auto w-full pt-2">
        <Settle n={n} />
      </div>
    </button>
  );
}

export function SummaryCard({
  title,
  tone,
  nodes,
  selectedId,
  onSelect,
}: {
  title: string;
  tone: Tone;
  nodes: NodeResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { headline, isQuote, proof, status } = summaryOf(nodes, title === "Hosting");
  return (
    <Card tone={tone} className="flex flex-col gap-3 !p-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex flex-col gap-2 text-left">
        <span className="flex items-center justify-between gap-2">
          <MonoLabel tone={tone}>{title}</MonoLabel>
          <ChevronDownIcon width={18} height={18} className={cn("transition-transform", open && "rotate-180")} />
        </span>
        <span className={cn("font-display leading-tight tracking-tight break-words", isQuote ? "line-clamp-3 text-[1.25rem] font-bold" : "text-[1.625rem] font-extrabold")}>
          {isQuote ? `“${headline}”` : headline}
        </span>
        {proof ? <span className="line-clamp-2 text-[0.9375rem] break-words text-mute">“{proof}”</span> : null}
        <span className="flex flex-wrap items-center gap-1.5">
          {nodes.map((n, i) => (
            <Chip key={n.id} status={n.state} label={i === 0 && status ? statusWord(n.state) : undefined} />
          ))}
        </span>
      </button>
      {open ? (
        <div className="flex flex-col gap-1 border-t border-line pt-2">
          {nodes.map((n) => (
            <SummaryRow key={n.id} n={n} on={selectedId === n.id} onSelect={onSelect} />
          ))}
        </div>
      ) : null}
    </Card>
  );
}

function PointRow({ n, open, selected, onToggle, onSelect, who, onShowOriginal }: { n: NodeResult; open: boolean; selected: boolean; onToggle: () => void; onSelect: () => void; who?: (messageId: string) => string; onShowOriginal?: () => void }) {
  const pulse = usePulse(n.id);
  const proof = proofOf(n);
  return (
    <li className={cn("border-b border-line last:border-b-0", pulse)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          onToggle();
          if (!selected) onSelect();
        }}
        className="flex min-h-12 w-full items-center gap-3 rounded-btn px-2 py-2 text-left hover:bg-ink/5"
      >
        <span aria-hidden className={cn("w-3 text-xl text-mute transition-transform", open && "rotate-90")}>›</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[1.0625rem] font-semibold">{n.label}</span>
          {/* the open row lists every quote in full */}
          {proof && !open ? (
            <span className="flex gap-1.5 text-[0.9375rem] text-mute">
              <span className="truncate">“{proof.quote}”</span>
              {proof.more ? <span className="shrink-0">+{proof.more} more</span> : null}
            </span>
          ) : null}
        </span>
        {n.value ? <span className="max-w-[45%] truncate text-[0.9375rem] text-mute">{formatValue(n.value)}</span> : null}
        <AiTag n={n} />
          <UnsureTag n={n} />
        <Chip status={stateToChip(n.state)} />
      </button>
      {open ? (
        <div className="mb-2 ml-8 rounded-btn bg-white/70 px-4 py-3 text-[0.9375rem]">
          {n.evidences.length ? (
            <ul className="flex flex-col gap-1">
              {n.evidences.map((e, i) => (
                <li key={e.start}>
                  {n.evidences.length > 1 ? <b className="mr-1">{["①", "②", "③", "④"][i] ?? i + 1}</b> : null}
                  <span className="rounded-sm bg-paper px-1">“{e.quote}”</span>{who ? <span className="text-mute"> · {who(e.messageId)}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-mute">Not mentioned yet.</p>
          )}
          {n.note ? <p className="mt-2 text-mute">{n.note}</p> : null}
          {n.vagueHits.length ? (
            <p className="mt-2 flex flex-wrap gap-2">
              {n.vagueHits.map((h) => (
                <span key={h.start} className="rounded-chip bg-lemon px-2 py-0.5 text-[0.875rem] font-semibold" title={h.fix}>
                  {h.term} · {h.category}
                </span>
              ))}
            </p>
          ) : null}
          <Settle n={n} />
          {onShowOriginal && n.evidences.length ? (
            <button type="button" onClick={() => { onSelect(); onShowOriginal(); }} className="mt-2 min-h-9 text-[0.875rem] font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
              Show in the original conversation
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function PointsList({
  title,
  nodes,
  selectedId,
  onSelect,
  who,
  onShowOriginal,
}: {
  title: string;
  nodes: NodeResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  who?: (messageId: string) => string;
  onShowOriginal?: () => void;
}) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  // blocking points always show; optional ones appear once the client has mentioned them
  const visible = showAll ? nodes : nodes.filter((n) => n.blocks || n.state !== "missing");
  const hidden = nodes.length - visible.length;
  const allOpen = visible.length > 0 && visible.every((n) => openIds.includes(n.id));
  return (
    <Card tone="lemon" className="!p-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-2">
        <h3 className="font-display text-[1.3125rem] font-bold tracking-tight">{title}</h3>
        <button
          type="button"
          className="min-h-9 rounded-btn px-2 text-[0.875rem] font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          onClick={() => setOpenIds(allOpen ? [] : visible.map((n) => n.id))}
        >
          {allOpen ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <ul className="flex flex-col">
        {visible.map((n) => (
          <PointRow
            key={n.id}
            n={n}
            open={openIds.includes(n.id)}
            selected={selectedId === n.id}
            onToggle={() => setOpenIds((o) => (o.includes(n.id) ? o.filter((x) => x !== n.id) : [...o, n.id]))}
            onSelect={() => onSelect(n.id)}
            who={who}
            onShowOriginal={onShowOriginal}
          />
        ))}
      </ul>
      {hidden > 0 || showAll ? (
        <button type="button" onClick={() => setShowAll((s) => !s)} className="mt-3 min-h-9 text-[0.875rem] font-semibold underline decoration-ink/30 underline-offset-4">
          {showAll ? "Show fewer" : `Show ${hidden} more points nobody has mentioned`}
        </button>
      ) : null}
    </Card>
  );
}

export function LookCard({ analysis, selectedId, onSelect, boardNote }: { analysis: Analysis; selectedId: string | null; onSelect: (id: string) => void; boardNote?: string }) {
  const style = analysis.evaluation.byId["look.style"];
  const logo = analysis.evaluation.byId["look.logo"];
  const vibe = [...new Set(style.vagueHits.map((h) => h.term))];
  const pulseStyle = usePulse(style.id);
  const pulseLogo = usePulse(logo.id);
  const settled = [style, logo].filter((n) => n.state === "confirmed" || n.state === "ruled_out").length;
  return (
    <Section
      title="Look"
      summary={
        <>
          <Chip status={style.state} />
          <Chip status={logo.state} />
          {settled} of 2
        </>
      }
    >
      <div className="flex flex-col gap-1">
        <button type="button" onClick={() => onSelect(style.id)} aria-pressed={selectedId === style.id} className={rowClass(selectedId === style.id, pulseStyle)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.9375rem] font-semibold">{style.label}</span>
            <span className="flex items-center gap-1.5"><AiTag n={style} /><UnsureTag n={style} /><Chip status={style.state} /></span>
          </div>
          <div className={valueClass(style)}><Answer n={style} /></div>
          {vibe.length ? (
            <p className="mt-2 flex flex-wrap gap-2">
              {vibe.map((v) => <span key={v} className="rounded-chip bg-lemon px-2 py-0.5 text-[0.875rem] font-semibold">{v}</span>)}
            </p>
          ) : null}
          <Settle n={style} />
        </button>
        <button type="button" onClick={() => onSelect(logo.id)} aria-pressed={selectedId === logo.id} className={cn(rowClass(selectedId === logo.id, pulseLogo), "flex items-center justify-between gap-2")}>
          <span className="text-[0.9375rem] font-semibold">Logo</span>
          <span className="flex items-center gap-2 text-[0.9375rem]"><Answer n={logo} /> <Chip status={logo.state} /></span>
        </button>
        {boardNote ? <p className="-mx-3 rounded-btn bg-white/70 p-3 text-[0.9375rem] font-semibold">{boardNote}</p> : null}
      </div>
    </Section>
  );
}

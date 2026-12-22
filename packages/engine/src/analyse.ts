import { clean, needsRoleMapping, type CleanOptions } from "./clean";
import { extract, type Extraction } from "./extract";
import { evaluate, type EvalOptions, type Evaluation } from "./tree/evaluate";
import type { CleanResult, Dropped, Message, SourceType } from "./types";

export interface AnalyseOptions extends CleanOptions, EvalOptions {}

export interface PasteInput {
  text: string;
  sourceType?: SourceType;
  /** source.start (relative to this paste) of dropped lines to keep. */
  restore?: number[];
}

export interface PasteSpan {
  index: number;
  /** Where this paste sits in `original`. */
  start: number;
  end: number;
  sourceType: SourceType;
}

export interface Analysis {
  /** All pastes joined by a blank line; every offset in the result points into this string. */
  original: string;
  clean: CleanResult;
  pastes: PasteSpan[];
  evaluation: Evaluation;
  extraction: Extraction;
  /** True when the speakers are not mapped yet. The app asks "Which one is you?". */
  rolesUnmapped: boolean;
}

const SEPARATOR = "\n\n";

/**
 * The whole rules-only pipeline over one or more pastes (a project's first message, later replies):
 * clean each paste, join them, evaluate, extract. No AI, no network.
 */
export function analyseMany(pastes: PasteInput[], opts: AnalyseOptions = {}): Analysis {
  const now = opts.now ?? new Date();
  const messages: Message[] = [];
  const dropped: Dropped[] = [];
  const spans: PasteSpan[] = [];
  const speakers = new Set<string>();
  let original = "";
  let dateOrder: CleanResult["dateOrder"];
  let guessed: boolean | undefined;
  let lastType: SourceType = "plain";

  pastes.forEach((p, i) => {
    const base = original.length === 0 && i === 0 ? 0 : original.length + SEPARATOR.length;
    if (i > 0) original += SEPARATOR;
    original += p.text;
    const r = clean(p.text, { ...opts, sourceType: p.sourceType, restore: p.restore });
    spans.push({ index: i, start: base, end: base + p.text.length, sourceType: r.sourceType });
    lastType = r.sourceType;
    if (r.dateOrder && !dateOrder) {
      dateOrder = r.dateOrder;
      guessed = r.dateOrderGuessed;
    }
    for (const m of r.messages) {
      messages.push({
        ...m,
        id: pastes.length > 1 ? `${i + 1}.${m.id}` : m.id,
        source: { start: m.source.start + base, end: m.source.end + base },
      });
      speakers.add(m.speaker);
    }
    for (const d of r.dropped) dropped.push({ ...d, source: { start: d.source.start + base, end: d.source.end + base } });
  });

  const merged: CleanResult = {
    sourceType: lastType,
    messages,
    dropped,
    speakers: [...speakers],
    dateOrder,
    dateOrderGuessed: guessed,
  };
  const order = opts.dateOrder ?? dateOrder;
  const evaluation = evaluate(messages, { ...opts, dateOrder: order, now });
  const extraction = extract(messages, evaluation, now, order);
  return { original, clean: merged, pastes: spans, evaluation, extraction, rolesUnmapped: needsRoleMapping(merged) };
}

/** One paste. */
export function analyse(original: string, opts: AnalyseOptions = {}): Analysis {
  return analyseMany([{ text: original, sourceType: opts.sourceType }], opts);
}

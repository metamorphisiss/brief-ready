import { findAmounts } from "./rules/amounts";
import { findDates } from "./rules/dates";
import { findResponsibilities } from "./rules/responsibilities";
import { saidWords, type Evaluation } from "./tree/evaluate";
import type { AmountHit, DateHit, DateOrder, Message, Responsibility } from "./types";

export interface Located<T> {
  hit: T;
  quote: string;
  messageId: string;
  /** Absolute offsets in the original. */
  start: number;
  end: number;
}

export interface Extraction {
  dates: Located<DateHit>[];
  amounts: Located<AmountHit>[];
  responsibilities: Responsibility[];
  /** "must use X", "only on mobile": constraints in the client's own words. */
  constraints: { kind: "tech" | "budget" | "timeline"; quote: string; messageId: string; start: number; end: number }[];
  /** Confirmed items for the brief, straight from the evaluated nodes. */
  deliverables: { nodeId: string; label: string; quote: string; value?: string }[];
}

const TECH_RE = /\b(?:must|has to|have to|need(?:s)? to|should|only|has got to)\s+(?:be\s+)?(?:use|using|work|run|support|integrate|be built|be made|be hosted|built on|made in|compatible|on mobile|mobile[- ]first|in wordpress|with)\b[^.!?\n]{0,80}/gi;

/** Confirmed pages and features, straight from the evaluated points (so a later AI upgrade can refresh them). */
export function deliverablesOf(evaluation: Evaluation): Extraction["deliverables"] {
  return evaluation.nodes
    .filter((n) => n.state === "confirmed" && n.evidence && (n.component === 1 || n.component === 2))
    .map((n) => ({ nodeId: n.id, label: n.label, quote: saidWords(n), value: n.value }));
}

export function extract(messages: Message[], evaluation: Evaluation, now: Date, order: DateOrder = "DMY"): Extraction {
  const dates: Extraction["dates"] = [];
  const amounts: Extraction["amounts"] = [];
  const constraints: Extraction["constraints"] = [];
  for (const m of messages) {
    if (m.role === "me") continue;
    const ref = m.timestamp ? new Date(m.timestamp.slice(0, 10) + "T00:00:00Z") : now;
    for (const d of findDates(m.text, ref, order)) {
      dates.push({ hit: d, quote: d.text, messageId: m.id, start: m.source.start + d.start, end: m.source.start + d.end });
    }
    for (const a of findAmounts(m.text)) {
      amounts.push({ hit: a, quote: a.text, messageId: m.id, start: m.source.start + a.start, end: m.source.start + a.end });
    }
    TECH_RE.lastIndex = 0;
    let x: RegExpExecArray | null;
    while ((x = TECH_RE.exec(m.text))) {
      constraints.push({ kind: "tech", quote: x[0], messageId: m.id, start: m.source.start + x.index, end: m.source.start + x.index + x[0].length });
    }
  }
  for (const a of amounts) {
    constraints.push({ kind: "budget", quote: a.quote, messageId: a.messageId, start: a.start, end: a.end });
  }
  return { dates, amounts, responsibilities: findResponsibilities(messages), constraints, deliverables: deliverablesOf(evaluation) };
}

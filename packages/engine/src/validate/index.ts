import { z } from "zod";
import { MaskState } from "../mask";
import { findAmounts } from "../rules/amounts";
import { findDates } from "../rules/dates";
import { isUndecided, saysUndecided } from "../rules/negation";
import { sentencesOf } from "../rules/sentences";
import { findVague } from "../rules/vague";
import { computeReadiness, isSpecific, type Evaluation, type NodeResult } from "../tree/evaluate";
import { nodesFor, type ProjectType } from "../tree/data";
import type { TreeNode } from "../tree/types";
import type { DateOrder, Message } from "../types";
import { locateQuote } from "./locate";

export { locateQuote };

/** What the model is allowed to return. Anything else is discarded whole. */
export const AiResultSchema = z.object({
  results: z
    .array(
      z.object({
        nodeId: z.string().min(1),
        mentioned: z.boolean(),
        ruledOut: z.boolean().optional().default(false),
        quote: z.string(),
        value: z.string().nullable().optional(),
      }),
    )
    .max(200),
});
export type AiResult = z.infer<typeof AiResultSchema>;

export interface ValidationNote {
  nodeId: string;
  kind: "accepted" | "quote_not_found" | "not_from_client" | "value_conflict" | "ignored";
  message: string;
}

export interface ValidationOutcome {
  evaluation: Evaluation;
  notes: ValidationNote[];
  /** True when the schema failed and the whole AI result was thrown away. */
  discarded: boolean;
}

const NEG_CUE = /\b(?:no|not|never|without|skip|exclude|don'?t|dont|do not|doesn'?t|won'?t|wont|nothing|none|out of scope|no need)\b/i;
const digitsOf = (s: string) => s.replace(/[^\d]/g, "");

export interface ValidateOptions {
  projectType?: ProjectType;
  nodes?: TreeNode[];
  dateOrder?: DateOrder;
  now?: Date;
}

/**
 * The gate. The AI only points at evidence; code decides the label:
 *  (a) the quote must be a literal substring of the original (after whitespace normalisation),
 *  (b) it must sit in a message from the client,
 *  (c) a claimed value must agree with what the rules read from the quote,
 *  (d) the schema must pass, otherwise the whole result is discarded and the rules output stands.
 */
export function applyAiResults(
  original: string,
  messages: Message[],
  evaluation: Evaluation,
  raw: unknown,
  mask: MaskState,
  opts: ValidateOptions = {},
): ValidationOutcome {
  const parsed = AiResultSchema.safeParse(raw);
  if (!parsed.success) return { evaluation, notes: [], discarded: true };

  const now = opts.now ?? new Date();
  const order = opts.dateOrder ?? "DMY";
  const treeNodes = opts.nodes ?? nodesFor(opts.projectType ?? evaluation.projectType);
  const nodes: NodeResult[] = evaluation.nodes.map((n) => ({ ...n, evidences: [...n.evidences], vagueHits: [...n.vagueHits] }));
  const byId: Record<string, NodeResult> = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const notes: ValidationNote[] = [];
  const pending: NodeResult[] = [];

  for (const r of parsed.data.results) {
    const node = byId[r.nodeId];
    const def = treeNodes.find((t) => t.id === r.nodeId);
    if (!node || !def) {
      notes.push({ nodeId: r.nodeId, kind: "ignored", message: "Unknown point." });
      continue;
    }
    // Rules already settled this node: the AI never overrides code.
    if (node.state === "confirmed" || node.state === "ruled_out") {
      notes.push({ nodeId: r.nodeId, kind: "ignored", message: "Already settled by the rules." });
      continue;
    }
    if (!r.mentioned) {
      // the rules were unsure and the model finds nothing: take the point back
      if (node.unsure) {
        Object.assign(node, { state: "missing", unsure: false, evidence: undefined, evidences: [], vagueHits: [], note: undefined, fromAi: true });
        if (def.conditional) {
          nodes.splice(nodes.indexOf(node), 1);
          delete byId[node.id];
        }
      }
      continue;
    }

    const quote = mask.restore(r.quote);
    const span = locateQuote(original, quote);
    if (!span) {
      node.state = "unclear";
      node.note = "quote not found";
      notes.push({ nodeId: r.nodeId, kind: "quote_not_found", message: "The model's quote is not in the original text." });
      continue;
    }
    const msg = messages.find((m) => span.start >= m.source.start && span.end <= m.source.end);
    if (!msg || msg.role === "me") {
      node.state = "unclear";
      node.note = "not from the client";
      notes.push({ nodeId: r.nodeId, kind: "not_from_client", message: "The quote is not from the client's words." });
      continue;
    }

    const exact = original.slice(span.start, span.end);
    node.unsure = false;
    node.evidence = { quote: exact, messageId: msg.id, start: span.start, end: span.end };
    if (!node.evidences.some((e) => e.start === span.start && e.end === span.end)) node.evidences.push(node.evidence);
    node.fromAi = true;
    node.vagueHits = findVague(exact).map((h) => ({ ...h, start: span.start + h.start, end: span.start + h.end }));

    // "Not sure if we need a blog" is neither a yes nor a no, even when the model quotes only "we need a blog".
    const open = sentencesOf([msg])
      .filter((s) => s.start < span.end && s.end > span.start)
      .every((s) => {
        const from = Math.max(0, span.start - s.start);
        return isUndecided(s.text, from) || saysUndecided(s.text.slice(from, span.end - s.start));
      });
    if (open) {
      node.state = "unclear";
      node.note = "The client has not decided yet.";
      continue;
    }

    // Negation is decided by code: the quote must carry a negation cue.
    if (r.ruledOut) {
      if (NEG_CUE.test(exact)) {
        node.state = "ruled_out";
        node.note = "Client ruled this out.";
        notes.push({ nodeId: r.nodeId, kind: "accepted", message: "Ruled out, quote verified." });
      } else {
        node.state = "unclear";
        node.note = "The quote does not say it is ruled out.";
      }
      continue;
    }

    const ref = msg.timestamp ? new Date(msg.timestamp.slice(0, 10) + "T00:00:00Z") : now;
    const spec = isSpecific(def.specific, def, exact, ref, order);

    // (c) a claimed value must agree with the rules' own reading of the quote
    if (spec.ok && r.value && (def.specific === "date" || def.specific === "amount")) {
      const dh = findDates(exact, ref, order).find((d) => d.kind === "exact");
      const ruleDigits =
        def.specific === "date" ? (dh && dh.kind === "exact" ? digitsOf(dh.iso) : "") : digitsOf(String(findAmounts(exact)[0]?.min ?? ""));
      const claimed = digitsOf(r.value);
      if (ruleDigits && claimed && !claimed.includes(ruleDigits) && !ruleDigits.includes(claimed)) {
        node.state = "unclear";
        node.conflict = true;
        node.note = "The model's value does not match the quote.";
        notes.push({ nodeId: r.nodeId, kind: "value_conflict", message: "Value differs from what the quote says." });
        continue;
      }
    }

    if (!spec.ok) {
      node.state = "unclear";
      node.note = "Mentioned, but no specific answer yet.";
      continue;
    }
    node.value = spec.value;
    // Tentatively confirm; parent-settled invariants run after the loop so result order never matters.
    node.state = "confirmed";
    node.note = undefined;
    pending.push(node);
  }

  const isSettled = (n: NodeResult | undefined) => !n || n.state === "confirmed" || n.state === "ruled_out";
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of pending) {
      if (node.state !== "confirmed") continue;
      const parent = node.parent ? byId[node.parent] : undefined;
      if (!isSettled(parent)) {
        node.state = "unclear";
        node.note = `Waiting on "${parent!.label}".`;
        changed = true;
      }
    }
  }
  for (const node of pending) {
    if (node.state === "confirmed") {
      notes.push({ nodeId: node.id, kind: "accepted", message: "Quote verified in the original." });
    }
  }

  return {
    evaluation: { ...evaluation, nodes, byId, readiness: computeReadiness(nodes) },
    notes,
    discarded: false,
  };
}

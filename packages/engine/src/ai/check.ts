import type { Analysis } from "../analyse";
import type { MaskState } from "../mask";
import { buildAiPayload, type AiPayload } from "../payload";
import type { Evaluation } from "../tree/evaluate";
import { applyAiResults, type ValidationNote } from "../validate";
import type { DateOrder } from "../types";
import { deliverablesOf } from "../extract";
import { cacheKeyInput } from "./config";
import { toAiResult, type ProviderOutput } from "./output";
import { buildAiRequest, type AiRequestText } from "./prompt";
import type { Attempt, RouteResult } from "./router";

export interface PreparedCheck {
  payload: AiPayload;
  mask: MaskState;
  request: AiRequestText;
  /** How many points the rules left open (the only ones the AI is asked about). */
  open: number;
  /** Input for the cache key: hash it. Identical masked pastes give identical keys. */
  cacheInput: string;
}

export type PrepareResult =
  | { ok: true; prepared: PreparedCheck }
  | { ok: false; reason: "nothing_to_check" }
  | { ok: false; reason: "leak"; leaks: string[] };

export interface CheckContext {
  clientName?: string;
  dateOrder?: DateOrder;
  ref?: Date;
}

/** Build the masked request. Refuses (reason "leak") if any identifier survived masking, so nothing is ever sent. */
export function prepareAiCheck(a: Analysis, ctx: CheckContext = {}): PrepareResult {
  const { payload, mask, leaks } = buildAiPayload(a.clean.messages, a.evaluation, ctx);
  if (leaks.length) return { ok: false, reason: "leak", leaks };
  if (payload.points.length === 0 || payload.messages.length === 0) return { ok: false, reason: "nothing_to_check" };
  return {
    ok: true,
    prepared: {
      payload,
      mask,
      request: buildAiRequest(payload, a.evaluation.projectType),
      open: payload.points.length,
      cacheInput: cacheKeyInput(JSON.stringify(payload), a.evaluation.projectType),
    },
  };
}

export type AiCheckResult =
  | {
      status: "ok";
      evaluation: Evaluation;
      extraction: Analysis["extraction"];
      notes: ValidationNote[];
      provider: { id: string; label: string; model: string };
      attempts: Attempt[];
      /** Points whose state or evidence changed because of the AI. */
      changed: string[];
    }
  | { status: "unavailable"; evaluation: Evaluation; attempts: Attempt[]; reason: "no_links" | "all_failed" }
  | { status: "blocked"; evaluation: Evaluation; leaks: string[] }
  | { status: "nothing_to_check"; evaluation: Evaluation };

/**
 * The whole AI step. `route` sends the request somewhere (the hosted server route, or the user's own key from the browser).
 * Whatever happens, the returned evaluation is never worse than the rules-only one.
 */
export async function aiCheck(
  a: Analysis,
  ctx: CheckContext,
  route: (request: AiRequestText, prepared: PreparedCheck) => Promise<RouteResult>,
): Promise<AiCheckResult> {
  const prep = prepareAiCheck(a, ctx);
  if (!prep.ok) {
    return prep.reason === "leak"
      ? { status: "blocked", evaluation: a.evaluation, leaks: prep.leaks }
      : { status: "nothing_to_check", evaluation: a.evaluation };
  }
  const { prepared } = prep;
  let routed: RouteResult;
  try {
    routed = await route(prepared.request, prepared);
  } catch {
    return { status: "unavailable", evaluation: a.evaluation, attempts: [], reason: "all_failed" };
  }
  if (!routed.ok) return { status: "unavailable", evaluation: a.evaluation, attempts: routed.attempts, reason: routed.reason };

  const applied = applyProviderOutput(a, ctx, prepared, routed.output);
  if (!applied) return { status: "unavailable", evaluation: a.evaluation, attempts: routed.attempts, reason: "all_failed" };
  return { status: "ok", ...applied, provider: routed.link, attempts: routed.attempts };
}

export interface Applied {
  evaluation: Evaluation;
  extraction: Analysis["extraction"];
  notes: ValidationNote[];
  /** Points whose state or evidence changed because of the AI. */
  changed: string[];
}

/** Run a provider's answer through the validator gate. Pure: used for fresh answers and for stored ones on reload. */
export function applyProviderOutput(a: Analysis, ctx: CheckContext, prepared: PreparedCheck, output: ProviderOutput): Applied | null {
  const out = applyAiResults(a.original, a.clean.messages, a.evaluation, toAiResult(output, prepared.mask), prepared.mask, {
    projectType: a.evaluation.projectType,
    dateOrder: ctx.dateOrder,
    now: ctx.ref,
  });
  if (out.discarded) return null;
  const before = a.evaluation.byId;
  const changed = Object.keys(before).filter((id) => {
    const b = before[id];
    const n = out.evaluation.byId[id];
    return !n || b.state !== n.state || b.evidences.length !== n.evidences.length || (n.fromAi && !b.fromAi);
  });
  return { evaluation: out.evaluation, extraction: { ...a.extraction, deliverables: deliverablesOf(out.evaluation) }, notes: out.notes, changed };
}

import { findLeftoverIdentifiers, maskMessages, type MaskedMessage, MaskState } from "./mask";
import type { Evaluation } from "./tree/evaluate";
import { unresolvedNodeIds } from "./tree/evaluate";
import { nodesFor } from "./tree/data";
import type { DateOrder, Message } from "./types";

export interface AiPayload {
  /** Only masked text and roles. No names, contacts, amounts, dates or counts. */
  messages: MaskedMessage[];
  /** Points the rules could not settle. The model only has to point at evidence for these. */
  points: { id: string; label: string; settledBy: string }[];
}

const SETTLED_BY: Record<string, string> = {
  mention: "the client names it",
  date: "an exact date is given",
  amount: "an amount or range is given",
  count: "a number is given",
  choice: "one of the listed options is chosen",
  count_or_choice: "a number or one of the options is given",
  terms: "a percentage or payment terms are given",
  look: "a colour, font, link or attached example is given",
  owner: "it says who does it",
  domain: "a domain name is given or who buys it",
};

export interface PayloadResult {
  payload: AiPayload;
  mask: MaskState;
  /** Always empty for a correct build. The app refuses to send if it is not. */
  leaks: string[];
}

/** Build the privacy-safe request body for the AI step. */
export function buildAiPayload(
  messages: Message[],
  evaluation: Evaluation,
  ctx: { clientName?: string; dateOrder?: DateOrder; ref?: Date } = {},
): PayloadResult {
  const { messages: masked, state } = maskMessages(messages, {
    names: ctx.clientName ? [ctx.clientName] : [],
    dateOrder: ctx.dateOrder,
    ref: ctx.ref,
  });
  const defs = nodesFor(evaluation.projectType);
  const points = unresolvedNodeIds(evaluation).map((id) => {
    const def = defs.find((d) => d.id === id);
    return { id, label: evaluation.byId[id].label, settledBy: SETTLED_BY[def?.specific ?? "mention"] };
  });
  const payload: AiPayload = { messages: masked, points };
  const names = [...messages.map((m) => m.speaker), ...(ctx.clientName ? [ctx.clientName] : [])];
  const leaks = findLeftoverIdentifiers(JSON.stringify(payload), names);
  return { payload, mask: state, leaks };
}

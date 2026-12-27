"use client";

import {
  buildCompareRequest, buildExtraReplyRequest, buildReadRequest, buildWriteRequest, checkCompare, checkReading, createRouterState, extraReplyProblem, hideForReply, parseCompare, parseRead, parseWrite, replyProblem, routeAi,
  type AiRequestText, type CompareInput, type CompareOutput, type Deal, type ExtraAsk, type ExtraReplyInput, type FetchLike, type PriceChoice, type ReadInput, type ReadOutput, type ReplyReading, type RouteOptions, type WriteInput, type WriteOutput,
} from "@/lib/engine";
import { localLink, ownLink, type AiPrefs } from "./prefs";

export type AiProblem = "off" | "leak" | "user_cap" | "no_links" | "unauthorized" | "unavailable" | "unusable";
export type AiResult<T> = { ok: true; value: T; by: string } | { ok: false; reason: AiProblem };

const browserFetch = (timeoutMs: number): FetchLike => (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });

/** Sends one step to the free chain, the user's own key or a local model, as chosen in Settings. Never throws. */
async function ask<T>(task: "read" | "write" | "compare" | "extra", input: object, request: AiRequestText, parse: NonNullable<RouteOptions<T>["parse"]>, prefs: AiPrefs): Promise<AiResult<T>> {
  if (prefs.mode === "off") return { ok: false, reason: "off" };
  try {
    if (prefs.mode !== "hosted") {
      const link = prefs.mode === "own" ? ownLink(prefs.own) : localLink(prefs.local);
      const timeoutMs = prefs.mode === "local" ? 60_000 : 20_000;
      // a fresh state each time: a key that was refused must not stay blocked once it is fixed
      const r = await routeAi<T>({ links: [link], fetch: browserFetch(timeoutMs), state: createRouterState(), request, parse, timeoutMs });
      return r.ok ? { ok: true, value: r.output, by: r.link.label } : { ok: false, reason: r.reason === "no_links" ? "no_links" : "unavailable" };
    }
    const res = await fetch("/api/ai/negotiate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, input, allowTraining: prefs.allowTraining }),
    });
    const body = (await res.json()) as { ok: boolean; output?: T; provider?: { label: string }; reason?: string };
    if (body.ok && body.output) return { ok: true, value: body.output, by: body.provider?.label ?? "AI" };
    const known: AiProblem[] = ["leak", "user_cap", "no_links", "unauthorized"];
    return { ok: false, reason: known.find((k) => k === body.reason) ?? "unavailable" };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export async function readReply(text: string, people: string[], items: ReadInput["items"], prefs: AiPrefs): Promise<AiResult<ReplyReading>> {
  const h = hideForReply(text, people);
  if (h.leaks.length) return { ok: false, reason: "leak" };
  const input: ReadInput = { message: h.text, items };
  const r = await ask<ReadOutput>("read", input, buildReadRequest(input), parseRead, prefs);
  return r.ok ? { ...r, value: checkReading(text, items, r.value, h.state) } : r;
}

/** Finds the work in the client's message and holds it against the deal. Quotes the client never wrote are dropped. */
export async function compareWork(text: string, people: string[], deal: Deal, kinds: PriceChoice[], prefs: AiPrefs): Promise<AiResult<ExtraAsk[]>> {
  const h = hideForReply(text, people);
  const leaks = [h.leaks.length > 0];
  const hide = (t: string) => {
    const r = hideForReply(t, people, h.state);
    leaks.push(r.leaks.length > 0);
    return r.text;
  };
  const input: CompareInput = {
    message: h.text,
    agreed: deal.items.slice(0, 60).map((x) => ({ id: x.id, label: hide(x.label), ...(x.said ? { said: hide(x.said) } : {}) })),
    leftOut: deal.leftOut.slice(0, 40).map((x) => ({ id: x.id, label: hide(x.label) })),
    kinds,
  };
  if (leaks.includes(true)) return { ok: false, reason: "leak" };
  const r = await ask<CompareOutput>("compare", input, buildCompareRequest(input), parseCompare, prefs);
  return r.ok ? { ...r, value: checkCompare(text, deal, kinds, r.value, h.state) } : r;
}

/** Asks for a reply with its gaps still open. One that breaks the rules is asked for once more, then refused. */
async function writeChecked<I extends { tweak?: string; previous?: string }>(task: "write" | "extra", input: I, build: (i: I) => AiRequestText, problem: (message: string) => string | null, prefs: AiPrefs): Promise<AiResult<string>> {
  let next = input;
  for (let i = 0; i < 2; i++) {
    const r = await ask<WriteOutput>(task, next, build(next), parseWrite, prefs);
    if (!r.ok) return r;
    const wrong = problem(r.value.message);
    if (!wrong) return { ...r, value: r.value.message };
    // the same request would get the same answer, so say what was wrong with it
    const fix = `It broke a rule: it has ${wrong}. Fix that.`;
    next = { ...input, previous: r.value.message.slice(0, 2000), tweak: input.tweak ? `${input.tweak}. ${fix}`.slice(0, 300) : fix };
  }
  return { ok: false, reason: "unusable" };
}

/** Hides one reply request. The names of extra work come from the client's words, and the tweak is typed by the user: both can hold a name or a number. */
function hider(message: string, people: string[]) {
  const said = hideForReply(message, people);
  let leak = said.leaks.length > 0;
  const hide = (t: string) => {
    const r = hideForReply(t, people, said.state);
    leak ||= r.leaks.length > 0;
    return r.text;
  };
  return { message: said.text, hide, leaked: () => leak };
}

export async function writeReply(raw: WriteInput, people: string[], prefs: AiPrefs): Promise<AiResult<string>> {
  const h = hider(raw.message, people);
  const input: WriteInput = { ...raw, message: h.message, extras: raw.extras.map(h.hide), tweak: raw.tweak && h.hide(raw.tweak) };
  if (h.leaked()) return { ok: false, reason: "leak" };
  return writeChecked("write", input, buildWriteRequest, (m) => replyProblem(m, input.approach, input.gaps), prefs);
}

export async function writeExtraReply(raw: ExtraReplyInput, people: string[], prefs: AiPrefs): Promise<AiResult<string>> {
  const h = hider(raw.message, people);
  // a hidden number is no use in the name of the work, and the AI may not repeat it
  const names = (xs: string[]) => xs.map((x) => h.hide(x).replace(/\s*\[[A-Z]+_\d+\]/g, "").trim() || "The extra work");
  const input: ExtraReplyInput = { ...raw, message: h.message, charge: names(raw.charge), time: names(raw.time), free: names(raw.free), included: names(raw.included), tweak: raw.tweak && h.hide(raw.tweak) };
  if (h.leaked()) return { ok: false, reason: "leak" };
  return writeChecked("extra", input, buildExtraReplyRequest, (m) => extraReplyProblem(m, input.gaps), prefs);
}

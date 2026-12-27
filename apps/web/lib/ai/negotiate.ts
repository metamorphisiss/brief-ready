"use client";

import {
  buildReadRequest, buildWriteRequest, checkReading, createRouterState, hideForReply, parseRead, parseWrite, replyProblem, routeAi,
  type AiRequestText, type FetchLike, type ReadInput, type ReadOutput, type ReplyReading, type RouteOptions, type WriteInput, type WriteOutput,
} from "@/lib/engine";
import { localLink, ownLink, type AiPrefs } from "./prefs";

export type AiProblem = "off" | "leak" | "user_cap" | "no_links" | "unauthorized" | "unavailable" | "unusable";
type Result<T> = { ok: true; value: T; by: string } | { ok: false; reason: AiProblem };

const browserState = createRouterState();
const browserFetch: FetchLike = (url, init) => fetch(url, init);

/** Sends one step to the free chain, the user's own key or a local model, as chosen in Settings. Never throws. */
async function ask<T>(task: "read" | "write", input: ReadInput | WriteInput, request: AiRequestText, parse: NonNullable<RouteOptions<T>["parse"]>, prefs: AiPrefs): Promise<Result<T>> {
  if (prefs.mode === "off") return { ok: false, reason: "off" };
  try {
    if (prefs.mode !== "hosted") {
      const link = prefs.mode === "own" ? ownLink(prefs.own) : localLink(prefs.local);
      const r = await routeAi<T>({ links: [link], fetch: browserFetch, state: browserState, request, parse, timeoutMs: prefs.mode === "local" ? 60_000 : 20_000 });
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

export async function readReply(text: string, people: string[], items: ReadInput["items"], prefs: AiPrefs): Promise<Result<ReplyReading>> {
  const h = hideForReply(text, people);
  if (h.leaks.length) return { ok: false, reason: "leak" };
  const input: ReadInput = { message: h.text, items };
  const r = await ask<ReadOutput>("read", input, buildReadRequest(input), parseRead, prefs);
  return r.ok ? { ...r, value: checkReading(text, items, r.value, h.state) } : r;
}

/** Writes the reply with its gaps still open. One that breaks the rules is asked for once more, then refused. */
export async function writeReply(raw: WriteInput, people: string[], prefs: AiPrefs): Promise<Result<string>> {
  const said = hideForReply(raw.message, people);
  // the names of extra work come from the client's words, and the tweak is typed by the user: both can hold a name or a number
  const hide = (t: string) => hideForReply(t, people, said.state);
  const tweak = raw.tweak ? hide(raw.tweak) : undefined;
  const extras = raw.extras.map(hide);
  if ([said, ...(tweak ? [tweak] : []), ...extras].some((h) => h.leaks.length)) return { ok: false, reason: "leak" };
  const input: WriteInput = { ...raw, message: said.text, extras: extras.map((x) => x.text), tweak: tweak?.text };
  let next = input;
  for (let i = 0; i < 2; i++) {
    const r = await ask<WriteOutput>("write", next, buildWriteRequest(next), parseWrite, prefs);
    if (!r.ok) return r;
    const wrong = replyProblem(r.value.message, input.approach, input.gaps);
    if (!wrong) return { ...r, value: r.value.message };
    // the same request would get the same answer, so say what was wrong with it
    const fix = `It broke a rule: it has ${wrong}. Fix that.`;
    next = { ...input, previous: r.value.message.slice(0, 2000), tweak: input.tweak ? `${input.tweak}. ${fix}`.slice(0, 300) : fix };
  }
  return { ok: false, reason: "unusable" };
}

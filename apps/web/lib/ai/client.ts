"use client";

import {
  aiCheck, createRouterState, routeAi, type AiCheckResult, type Analysis, type CheckContext, type FetchLike, type ProviderOutput,
  type RouteResult, type PreparedCheck,
} from "@/lib/engine";
import { DEMO_FIRST_PASTE } from "@/lib/engine";
import { localLink, ownLink, type AiPrefs } from "./prefs";

/** Small, fast, non-cryptographic hash: enough to tell whether a stored AI answer still matches the current masked paste. */
export function hashOf(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export interface StoredAi {
  hash: string;
  output: ProviderOutput;
  provider: { id: string; label: string; model: string };
  at: string;
}

const CACHE_KEY = "briefready.ai.cache.v1";
type CacheMap = Record<string, StoredAi>;
const readCache = (): CacheMap => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as CacheMap;
  } catch {
    return {};
  }
};
function writeCache(hash: string, v: StoredAi) {
  const all = { ...readCache(), [hash]: v };
  const keys = Object.keys(all);
  if (keys.length > 40) for (const k of keys.slice(0, keys.length - 40)) delete all[k];
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    // cache is optional
  }
}

/** The answers quote the client, so they go when the projects go. */
export function clearAiCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // storage blocked: nothing was saved either
  }
}

const browserFetch = (timeoutMs: number): FetchLike => (url, init) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });

/** Used only if every provider fails on the bakery demo, so a demo never depends on a live call. */
function demoFixture(prepared: PreparedCheck): ProviderOutput | null {
  const text = prepared.payload.messages.map((m) => m.text).join("\n");
  if (!DEMO_FIRST_PASTE.includes("Something modern and clean") || !text.includes("Something modern and clean")) return null;
  return {
    nodes: [
      { nodeId: "info.navigation", status: "specific" as const, quote: "Pages: Home, Menu, About and Contact.", value: "", reason: "The client lists the pages." },
    ],
  };
}

export type HostedReason = "user_cap" | "no_links" | "all_failed" | "bad_request" | "leak" | "network";

export interface RunOutcome {
  result: AiCheckResult;
  /** Raw model output to store on the project when the status is "ok". */
  stored?: StoredAi;
  fromCache: boolean;
  hostedReason?: HostedReason;
  usedFixture?: boolean;
}

/** One AI check: cache → hosted route / own key / local model → validator. Never throws, never returns worse than rules-only. */
export async function runAiCheck(a: Analysis, ctx: CheckContext, prefs: AiPrefs, demo: boolean): Promise<RunOutcome> {
  let captured: StoredAi | undefined;
  let fromCache = false;
  let hostedReason: HostedReason | undefined;
  let usedFixture = false;

  const route = async (request: { system: string; user: string }, prepared: PreparedCheck): Promise<RouteResult> => {
    const hash = hashOf(prepared.cacheInput);
    const hit = readCache()[hash];
    if (hit) {
      fromCache = true;
      captured = hit;
      return { ok: true, output: hit.output, link: { ...hit.provider, label: `${hit.provider.label}, saved` }, attempts: [] };
    }

    let routed: RouteResult;
    if (prefs.mode === "hosted") {
      try {
        const res = await fetch("/api/ai/analyse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectType: a.evaluation.projectType, payload: prepared.payload, allowTraining: prefs.allowTraining }),
        });
        const body = (await res.json()) as { ok: boolean; output?: ProviderOutput; provider?: { id: string; label: string; model: string }; reason?: HostedReason };
        if (body.ok && body.output && body.provider) routed = { ok: true, output: body.output, link: body.provider, attempts: [] };
        else {
          hostedReason = body.reason ?? "all_failed";
          routed = { ok: false, reason: body.reason === "no_links" ? "no_links" : "all_failed", attempts: [] };
        }
      } catch {
        hostedReason = "network";
        routed = { ok: false, reason: "all_failed", attempts: [] };
      }
    } else {
      const link = prefs.mode === "own" ? ownLink(prefs.own) : localLink(prefs.local);
      const timeoutMs = prefs.mode === "local" ? 60_000 : 20_000;
      routed = await routeAi({ links: [link], fetch: browserFetch(timeoutMs), state: createRouterState(), request, timeoutMs });
    }

    if (!routed.ok && demo) {
      const fx = demoFixture(prepared);
      if (fx) {
        usedFixture = true;
        const link = { id: "demo", label: "Saved demo result", model: "fixture" };
        captured = { hash, output: fx, provider: link, at: new Date().toISOString() };
        return { ok: true, output: fx, link, attempts: routed.attempts };
      }
    }
    if (routed.ok) {
      captured = { hash, output: routed.output, provider: routed.link, at: new Date().toISOString() };
      writeCache(hash, captured);
    }
    return routed;
  };

  const result = await aiCheck(a, ctx, route);
  return { result, stored: captured, fromCache, hostedReason, usedFixture };
}

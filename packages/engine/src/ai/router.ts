import { parseModelText, type ProviderOutput } from "./output";
import { REPAIR_PROMPT, type AiRequestText } from "./prompt";
import { buildHttpRequest, extractText, hasCredentials, type ChatTurn, type Link } from "./providers";

export interface FetchResponse {
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}
export type FetchLike = (url: string, init: { method: "POST"; headers: Record<string, string>; body: string }) => Promise<FetchResponse>;

/** Circuits and daily counters. The server keeps one for the whole process; the browser keeps its own in Own-key mode. */
export interface RouterState {
  circuits: Map<string, { until: number; strikes: number }>;
  usage: Map<string, number>;
}
export const createRouterState = (): RouterState => ({ circuits: new Map(), usage: new Map() });

export type AttemptOutcome =
  | "ok"
  | "skipped_disabled"
  | "skipped_no_key"
  | "skipped_training"
  | "skipped_circuit"
  | "skipped_cap"
  | "rate_limited"
  | "server_error"
  | "unauthorized"
  | "http_error"
  | "timeout"
  | "network"
  | "bad_output";

export interface Attempt {
  linkId: string;
  label: string;
  outcome: AttemptOutcome;
  status?: number;
  ms?: number;
}

export interface RouteOptions<T = ProviderOutput> {
  links: Link[];
  fetch: FetchLike;
  state: RouterState;
  request: AiRequestText;
  /** Reads the model's text. Left out: the brief check's reader. A bad answer gets one repair try, then the next link. */
  parse?: (text: string) => { ok: true; output: T } | { ok: false; error: string };
  /** Lets links that may use content for training run (default false). */
  allowTraining?: boolean;
  timeoutMs?: number;
  now?: () => number;
}

export type RouteResult<T = ProviderOutput> =
  | { ok: true; output: T; link: { id: string; label: string; model: string }; attempts: Attempt[] }
  | { ok: false; reason: "no_links" | "all_failed"; attempts: Attempt[] };

const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
const BACKOFF_MS = [60_000, 5 * 60_000];
const BAD_KEY_MS = 60 * 60_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const h = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => { clearTimeout(h); resolve(v); },
      (e) => { clearTimeout(h); reject(e); },
    );
  });
}

function openCircuit(state: RouterState, id: string, now: number, retryAfterMs?: number, ms?: number) {
  const prev = state.circuits.get(id);
  const strikes = (prev?.strikes ?? 0) + 1;
  const wait = ms ?? retryAfterMs ?? BACKOFF_MS[Math.min(strikes - 1, BACKOFF_MS.length - 1)];
  state.circuits.set(id, { until: now + wait, strikes });
}

/** How many requests a link has used today (UTC). */
export function usageToday(state: RouterState, id: string, now = Date.now()): number {
  return state.usage.get(`${id}:${dayKey(now)}`) ?? 0;
}

/**
 * Try each link in order and return the first validated reply. Never retries a failing link twice in one request
 * (except one repair retry for invalid JSON). Never throws: every failure is recorded and the next link is tried.
 */
export async function routeAi<T = ProviderOutput>(o: RouteOptions<T>): Promise<RouteResult<T>> {
  const read = o.parse ?? (parseModelText as NonNullable<RouteOptions<T>["parse"]>);
  const now = o.now ?? (() => Date.now());
  const timeout = o.timeoutMs ?? 12_000;
  const attempts: Attempt[] = [];
  let tried = 0;

  for (const link of o.links) {
    const rec = (outcome: AttemptOutcome, extra: Partial<Attempt> = {}) => attempts.push({ linkId: link.id, label: link.label, outcome, ...extra });
    const t = now();
    if (!link.enabled) { rec("skipped_disabled"); continue; }
    if (link.usesDataForTraining && !o.allowTraining) { rec("skipped_training"); continue; }
    if (!hasCredentials(link)) { rec("skipped_no_key"); continue; }
    if ((o.state.circuits.get(link.id)?.until ?? 0) > t) { rec("skipped_circuit"); continue; }
    if (link.dailyCap && usageToday(o.state, link.id, t) >= link.dailyCap) { rec("skipped_cap"); continue; }
    tried++;

    let extra: ChatTurn[] = [];
    let linkDone = false;
    for (let pass = 0; pass < 2 && !linkDone; pass++) {
      const started = now();
      const req = buildHttpRequest(link, o.request, extra);
      const k = `${link.id}:${dayKey(started)}`;
      o.state.usage.set(k, (o.state.usage.get(k) ?? 0) + 1);

      let res: FetchResponse;
      try {
        res = await withTimeout(o.fetch(req.url, { method: "POST", headers: req.headers, body: req.body }), timeout);
      } catch (e) {
        const isTimeout = e instanceof Error && e.message === "timeout";
        openCircuit(o.state, link.id, now());
        rec(isTimeout ? "timeout" : "network", { ms: now() - started });
        linkDone = true;
        break;
      }
      const ms = now() - started;

      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get("retry-after"));
        openCircuit(o.state, link.id, now(), Number.isFinite(ra) && ra > 0 ? ra * 1000 : undefined);
        rec(res.status === 429 ? "rate_limited" : "server_error", { status: res.status, ms });
        linkDone = true;
        break;
      }
      if (res.status === 401 || res.status === 403) {
        openCircuit(o.state, link.id, now(), undefined, BAD_KEY_MS);
        rec("unauthorized", { status: res.status, ms });
        linkDone = true;
        break;
      }
      if (res.status < 200 || res.status >= 300) {
        rec("http_error", { status: res.status, ms });
        linkDone = true;
        break;
      }

      let text: string | null = null;
      try {
        text = extractText(link, JSON.parse(await res.text()));
      } catch {
        text = null;
      }
      const parsed = text === null ? ({ ok: false, error: "unrecognised response" } as const) : read(text);
      if (parsed.ok) {
        o.state.circuits.delete(link.id);
        rec("ok", { status: res.status, ms });
        return { ok: true, output: parsed.output, link: { id: link.id, label: link.label, model: link.model }, attempts };
      }
      if (pass === 0 && text) {
        // one repair retry on the same link, then move on
        extra = [{ role: "assistant", content: text.slice(0, 4000) }, { role: "user", content: REPAIR_PROMPT }];
        continue;
      }
      rec("bad_output", { status: res.status, ms });
      linkDone = true;
    }
  }
  return { ok: false, reason: tried === 0 ? "no_links" : "all_failed", attempts };
}

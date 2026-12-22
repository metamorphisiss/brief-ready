import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createRouterState, type ProviderOutput } from "@/lib/engine";

/**
 * Process-wide state for the hosted chain: provider circuits and counters, the answer cache and per-user counters.
 * It lives in memory, so it resets when the server restarts. The `ai_usage` table (supabase/migrations/0002) is the
 * durable version once Supabase keys exist. Only counts and provider names are kept, never text.
 */
interface Store {
  router: ReturnType<typeof createRouterState>;
  cache: Map<string, { at: number; output: ProviderOutput; provider: { id: string; label: string; model: string } }>;
  users: Map<string, number>;
}
const g = globalThis as unknown as { __briefreadyAi?: Store };
export const store: Store = (g.__briefreadyAi ??= { router: createRouterState(), cache: new Map(), users: new Map() });

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newAnonId = () => randomUUID();

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 500;

export function cacheGet(key: string) {
  const hit = store.cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    store.cache.delete(key);
    return null;
  }
  return hit;
}

export function cachePut(key: string, value: Omit<NonNullable<ReturnType<typeof cacheGet>>, "at">) {
  if (store.cache.size >= CACHE_MAX) store.cache.delete(store.cache.keys().next().value as string);
  store.cache.set(key, { ...value, at: Date.now() });
}

const day = () => new Date().toISOString().slice(0, 10);

/** Counts one AI analysis for the user today. Returns false (and counts nothing) when they are at their cap. */
export function takeUserCredit(userId: string, cap: number): { ok: boolean; used: number } {
  const k = `${userId}:${day()}`;
  const used = store.users.get(k) ?? 0;
  if (used >= cap) return { ok: false, used };
  store.users.set(k, used + 1);
  return { ok: true, used: used + 1 };
}

export function refundUserCredit(userId: string) {
  const k = `${userId}:${day()}`;
  const used = store.users.get(k) ?? 0;
  if (used > 0) store.users.set(k, used - 1);
}

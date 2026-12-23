import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createRouterState, type ProviderOutput } from "@/lib/engine";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Process-wide state for the hosted chain: provider circuits and counters, the answer cache and fallback per-user counters.
 * Daily user counters persist in `public.ai_usage` (supabase/migrations/0002_ai_usage.sql) when Supabase secret keys are set.
 * The answer cache stays in memory so no message text or AI output is ever written to the database.
 */
interface Store {
  router: ReturnType<typeof createRouterState>;
  cache: Map<string, { at: number; output: ProviderOutput; provider: { id: string; label: string; model: string } }>;
  users: Map<string, number>;
}
const g = globalThis as unknown as { __briefreadyAi?: Store; __briefreadyAiWarned?: boolean };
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

const isMissingOrDenied = (code?: string) =>
  code === "PGRST205" || code === "42P01" || code === "PGRST202" || code === "42883" || code === "42501";

function toError(err: { code?: string; message?: string; hint?: string }): Error {
  return new Error(`[ai] ${err.code ?? "db"}: ${err.message ?? "database error"}${err.hint ? ` (${err.hint})` : ""}`);
}

function warnFallback(err?: { code?: string; message?: string; hint?: string }) {
  if (g.__briefreadyAiWarned) return;
  g.__briefreadyAiWarned = true;
  console.warn("[ai] falling back to in-memory usage counters:", err?.code ?? "", err?.message ?? "unavailable", err?.hint ?? "");
}

/** Counts one AI analysis for the user today. Returns false (and counts nothing) when they are at their cap. */
export async function takeUserCredit(userId: string, cap: number): Promise<{ ok: boolean; used: number }> {
  const admin = createAdminClient();
  if (admin) {
    const scope = `user:${userId}`;
    const { data, error } = await admin.rpc("bump_ai_usage", { p_scope: scope, p_cap: cap });
    if (!error) {
      const ok = Boolean(data);
      const { data: row } = await admin
        .from("ai_usage")
        .select("calls")
        .eq("day", day())
        .eq("scope", scope)
        .maybeSingle();
      return { ok, used: typeof row?.calls === "number" ? row.calls : ok ? 1 : cap };
    }
    if (isMissingOrDenied(error.code)) {
      warnFallback(error);
    } else {
      throw toError(error);
    }
  }
  const k = `${userId}:${day()}`;
  const used = store.users.get(k) ?? 0;
  if (used >= cap) return { ok: false, used };
  store.users.set(k, used + 1);
  return { ok: true, used: used + 1 };
}

export async function refundUserCredit(userId: string): Promise<void> {
  const admin = createAdminClient();
  if (admin) {
    const scope = `user:${userId}`;
    const { error } = await admin.rpc("refund_ai_usage", { p_scope: scope });
    if (!error) return;
    if (error.code === "PGRST202" || error.code === "42883") {
      // Migration 0002 was applied before refund_ai_usage was added; decrement directly.
      const today = day();
      const { data: row } = await admin
        .from("ai_usage")
        .select("calls")
        .eq("day", today)
        .eq("scope", scope)
        .maybeSingle();
      if (row && typeof row.calls === "number" && row.calls > 0) {
        await admin.from("ai_usage").update({ calls: row.calls - 1 }).eq("day", today).eq("scope", scope);
      }
      return;
    }
    if (isMissingOrDenied(error.code)) {
      warnFallback(error);
    } else {
      throw toError(error);
    }
  }
  const k = `${userId}:${day()}`;
  const used = store.users.get(k) ?? 0;
  if (used > 0) store.users.set(k, used - 1);
}

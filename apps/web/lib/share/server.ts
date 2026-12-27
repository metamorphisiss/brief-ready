import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { ShareAnswer, ShareQuestion } from "@/lib/engine";
import { isExpired, purgeExpiredFromMap, wipeShareContent } from "@/lib/share/cleanup";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Share links backed by `public.share_links` (supabase/migrations/0003_share_links.sql) when Supabase secret keys are set,
 * with an in-memory fallback for preview mode (or before migration 0003 has been run).
 * What is stored for a link: the questions the freelancer chose to share and the answers the client typed. Nothing else.
 */
export interface Submission {
  id: string;
  at: string;
  answers: ShareAnswer[];
}

export interface ShareRecord {
  token: string;
  ownerHash: string;
  createdAt: string;
  expiresAt: string;
  revoked: boolean;
  fromName: string;
  questions: ShareQuestion[];
  submissions: Submission[];
}

interface ShareRow {
  token: string;
  owner_hash: string;
  created_at: string;
  expires_at: string;
  revoked: boolean;
  from_name: string;
  questions: ShareQuestion[];
  submissions: Submission[];
}

interface Store {
  shares: Map<string, ShareRecord>;
  hits: Map<string, number[]>;
  creates: Map<string, number[]>;
}
const g = globalThis as unknown as {
  __briefreadyShare?: Store;
  __briefreadyShareWarned?: boolean;
  __briefreadyShareLastPurge?: number;
};
const store: Store = (g.__briefreadyShare ??= { shares: new Map(), hits: new Map(), creates: new Map() });

const MAX_IN_MEMORY_SHARES = 1000;
const PURGE_INTERVAL_MS = 60 * 60 * 1000;
const CREATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_CREATES_PER_WINDOW = 20;

const sha = (s: string) => createHash("sha256").update(s).digest();

const isMissingOrDeniedTable = (code?: string) => code === "PGRST205" || code === "42P01" || code === "42501";
const isMissingFn = (code?: string) => code === "PGRST202" || code === "42883";

function toError(err: { code?: string; message?: string; hint?: string }): Error {
  return new Error(`[share] ${err.code ?? "db"}: ${err.message ?? "database error"}${err.hint ? ` (${err.hint})` : ""}`);
}

function warnFallback(err?: { code?: string; message?: string; hint?: string }) {
  if (g.__briefreadyShareWarned) return;
  g.__briefreadyShareWarned = true;
  console.warn("[share] falling back to in-memory share links (run 0003_share_links.sql and 0004_service_role_grants.sql):", err?.code ?? "", err?.message ?? "unavailable", err?.hint ?? "");
}

function fromRow(row: ShareRow): ShareRecord {
  return {
    token: row.token,
    ownerHash: row.owner_hash,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    revoked: row.revoked,
    fromName: row.from_name,
    questions: row.questions ?? [],
    submissions: row.submissions ?? [],
  };
}

/** An answer sent just before a link expired waits this long to be collected. The same number is in 0006_share_links_cleanup.sql. */
const KEEP_AFTER_EXPIRY_MS = 30 * 86_400_000;

/** Deletes share links that expired more than 30 days ago from memory and (when configured) from Supabase. */
export async function purgeExpiredShares(now = Date.now()): Promise<void> {
  const before = now - KEEP_AFTER_EXPIRY_MS;
  purgeExpiredFromMap(store.shares, before);
  const admin = createAdminClient();
  if (!admin) return;
  const { error } = await admin.from("share_links").delete().lt("expires_at", new Date(before).toISOString());
  if (!error) return;
  if (isMissingOrDeniedTable(error.code)) {
    warnFallback(error);
  } else {
    console.warn("[share] failed to purge expired share links:", error.code ?? "", error.message ?? "");
  }
}

async function maybePurgeExpired(now = Date.now()): Promise<void> {
  if (now - (g.__briefreadyShareLastPurge ?? 0) < PURGE_INTERVAL_MS) return;
  g.__briefreadyShareLastPurge = now;
  await purgeExpiredShares(now);
}

export async function createShare(input: { questions: ShareQuestion[]; fromName: string; expiryDays: number }) {
  const token = randomBytes(24).toString("base64url"); // 192 bits
  const ownerKey = randomBytes(24).toString("base64url");
  const now = Date.now();
  await maybePurgeExpired(now);
  const rec: ShareRecord = {
    token,
    ownerHash: sha(ownerKey).toString("hex"),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + input.expiryDays * 86_400_000).toISOString(),
    revoked: false,
    fromName: input.fromName,
    questions: input.questions,
    submissions: [],
  };

  const admin = createAdminClient();
  if (admin) {
    const { error } = await admin.from("share_links").insert({
      token: rec.token,
      owner_hash: rec.ownerHash,
      created_at: rec.createdAt,
      expires_at: rec.expiresAt,
      revoked: rec.revoked,
      from_name: rec.fromName,
      questions: rec.questions,
      submissions: rec.submissions,
    });
    if (!error) return { token, ownerKey, expiresAt: rec.expiresAt };
    if (isMissingOrDeniedTable(error.code)) {
      warnFallback(error);
    } else {
      throw toError(error);
    }
  }

  purgeExpiredFromMap(store.shares, now - KEEP_AFTER_EXPIRY_MS);
  if (store.shares.size >= MAX_IN_MEMORY_SHARES) {
    const oldest = store.shares.keys().next().value;
    if (oldest !== undefined) store.shares.delete(oldest);
  }
  store.shares.set(token, rec);
  return { token, ownerKey, expiresAt: rec.expiresAt };
}

export type Lookup = { status: "ok"; share: ShareRecord } | { status: "missing" | "revoked" | "expired" };

/** The link as stored, working or not. Only for its owner: visitors go through `lookup`. */
export async function find(token: string): Promise<ShareRecord | undefined> {
  if (typeof token !== "string" || token.length > 64) return undefined;
  const admin = createAdminClient();
  if (!admin) return store.shares.get(token);
  const { data, error } = await admin
    .from("share_links")
    .select("token, owner_hash, created_at, expires_at, revoked, from_name, questions, submissions")
    .eq("token", token)
    .maybeSingle();
  if (!error) return data ? fromRow(data as ShareRow) : undefined;
  if (!isMissingOrDeniedTable(error.code)) throw toError(error);
  warnFallback(error);
  return store.shares.get(token);
}

/** Why a link no longer works, or null while it does. */
export function deadReason(share: Pick<ShareRecord, "revoked" | "expiresAt">): "revoked" | "expired" | null {
  return isExpired(share.expiresAt) ? "expired" : share.revoked ? "revoked" : null;
}

export async function lookup(token: string): Promise<Lookup> {
  const share = await find(token);
  await maybePurgeExpired();
  if (!share) return { status: "missing" };
  const dead = deadReason(share);
  return dead ? { status: dead } : { status: "ok", share };
}

export function isOwner(share: Pick<ShareRecord, "ownerHash">, ownerKey: string): boolean {
  const a = sha(ownerKey);
  const b = Buffer.from(share.ownerHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Changes a link in the database, or in memory when there is none. */
async function change(token: string, row: Partial<ShareRow>, inMemory: (s: ShareRecord) => void): Promise<void> {
  const admin = createAdminClient();
  if (admin) {
    const { error } = await admin.from("share_links").update(row).eq("token", token);
    if (error && !isMissingOrDeniedTable(error.code)) throw toError(error);
    if (error) warnFallback(error);
  }
  const s = store.shares.get(token);
  if (s) inMemory(s);
}

/** Turns the link off and hands back its answers. Nothing is wiped yet: the owner may not have them all. */
export async function revoke(token: string): Promise<Submission[]> {
  await change(token, { revoked: true }, (s) => { s.revoked = true; });
  // read after turning it off, so an answer that arrived just before is included
  return (await find(token))?.submissions ?? [];
}

/** Wipes a dead link once its owner has the answers. Refuses while the link still works, as more could arrive. */
export async function clearShare(token: string): Promise<boolean> {
  const share = await find(token);
  if (!share) return true;
  if (!deadReason(share)) return false;
  await change(token, { revoked: true, from_name: "", questions: [], submissions: [] }, wipeShareContent);
  return true;
}

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_IP_WINDOW = 10;
const MAX_PER_TOKEN_WINDOW = 50;

/** At most 20 share links an hour per creator key (user id or client IP). */
export function allowCreateShare(who: string): boolean {
  const now = Date.now();
  const recent = (store.creates.get(who) ?? []).filter((t) => now - t < CREATE_WINDOW_MS);
  if (recent.length >= MAX_CREATES_PER_WINDOW) {
    store.creates.set(who, recent);
    return false;
  }
  recent.push(now);
  store.creates.set(who, recent);
  if (store.creates.size > 5000) store.creates.delete(store.creates.keys().next().value as string);
  return true;
}

/** At most 10 submissions an hour per link+address, and 50 an hour per link overall. */
export function allowSubmission(token: string, ip: string): boolean {
  const now = Date.now();
  const tokenKey = `token:${token}`;
  const tokenRecent = (store.hits.get(tokenKey) ?? []).filter((t) => now - t < WINDOW_MS);
  if (tokenRecent.length >= MAX_PER_TOKEN_WINDOW) {
    store.hits.set(tokenKey, tokenRecent);
    return false;
  }

  const ipKey = `${token}|${ip}`;
  const ipRecent = (store.hits.get(ipKey) ?? []).filter((t) => now - t < WINDOW_MS);
  if (ipRecent.length >= MAX_PER_IP_WINDOW) {
    store.hits.set(ipKey, ipRecent);
    return false;
  }

  tokenRecent.push(now);
  ipRecent.push(now);
  store.hits.set(tokenKey, tokenRecent);
  store.hits.set(ipKey, ipRecent);
  if (store.hits.size > 5000) store.hits.delete(store.hits.keys().next().value as string);
  return true;
}

/** Saves an answer. Null when the link stopped working in the meantime, so the client is never told it was sent. */
export async function addSubmission(share: ShareRecord, answers: ShareAnswer[]): Promise<Submission | null> {
  const sub: Submission = { id: randomBytes(8).toString("hex"), at: new Date().toISOString(), answers };
  const admin = createAdminClient();
  if (admin) {
    let { error } = await admin.rpc("append_share_submission", { p_token: share.token, p_submission: sub });
    if (error && isMissingFn(error.code)) {
      ({ error } = await admin
        .from("share_links")
        .update({ submissions: [...share.submissions, sub] })
        .eq("token", share.token)
        .eq("revoked", false)
        .gt("expires_at", new Date().toISOString()));
    }
    if (!error) {
      // the database skips a dead link without an error, so check that the answer is really there
      const now = await find(share.token);
      return now && !deadReason(now) && now.submissions.some((s) => s.id === sub.id) ? sub : null;
    }
    if (!isMissingOrDeniedTable(error.code)) throw toError(error);
    warnFallback(error);
  }
  const live = store.shares.get(share.token);
  if (!live || deadReason(live)) return null;
  live.submissions.push(sub);
  return sub;
}

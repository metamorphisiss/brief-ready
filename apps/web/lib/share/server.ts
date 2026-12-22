import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { ShareAnswer, ShareQuestion } from "@/lib/engine";

/**
 * Share links held in server memory (preview mode: they vanish when the server restarts).
 * The Supabase version keeps the same shape in a `share_links` table, read only through these functions with the secret key.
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

interface Store {
  shares: Map<string, ShareRecord>;
  hits: Map<string, number[]>;
}
const g = globalThis as unknown as { __briefreadyShare?: Store };
const store: Store = (g.__briefreadyShare ??= { shares: new Map(), hits: new Map() });

const sha = (s: string) => createHash("sha256").update(s).digest();

export function createShare(input: { questions: ShareQuestion[]; fromName: string; expiryDays: number }) {
  const token = randomBytes(24).toString("base64url"); // 192 bits
  const ownerKey = randomBytes(24).toString("base64url");
  const now = Date.now();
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
  store.shares.set(token, rec);
  return { token, ownerKey, expiresAt: rec.expiresAt };
}

export type Lookup = { status: "ok"; share: ShareRecord } | { status: "missing" | "revoked" | "expired" };

export function lookup(token: string): Lookup {
  const share = typeof token === "string" && token.length <= 64 ? store.shares.get(token) : undefined;
  if (!share) return { status: "missing" };
  if (share.revoked) return { status: "revoked" };
  if (Date.parse(share.expiresAt) < Date.now()) return { status: "expired" };
  return { status: "ok", share };
}

export function isOwner(share: ShareRecord, ownerKey: string): boolean {
  const a = sha(ownerKey);
  const b = Buffer.from(share.ownerHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function revoke(token: string) {
  const s = store.shares.get(token);
  if (s) s.revoked = true;
}

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 10;

/** At most 10 submissions an hour per link and per address. Returns false when the caller should back off. */
export function allowSubmission(token: string, ip: string): boolean {
  const k = `${token}|${ip}`;
  const now = Date.now();
  const recent = (store.hits.get(k) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    store.hits.set(k, recent);
    return false;
  }
  recent.push(now);
  store.hits.set(k, recent);
  if (store.hits.size > 5000) store.hits.delete(store.hits.keys().next().value as string);
  return true;
}

export function addSubmission(share: ShareRecord, answers: ShareAnswer[]): Submission {
  const sub = { id: randomBytes(8).toString("hex"), at: new Date().toISOString(), answers };
  share.submissions.push(sub);
  return sub;
}

import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Pack } from "@/lib/handover/pack";
import { purgeExpiredFromMap } from "@/lib/share/cleanup";
import { deadReason } from "@/lib/share/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Handover pages, in `public.handover_packs` (supabase/migrations/0007_handover_packs.sql). Only the server reads or
 * writes the table; the client's token opens a page and the owner key changes it. In preview mode (no Supabase keys)
 * pages live in memory. With keys but no table it fails: a page meant to last a year must not vanish on a restart.
 */
export interface PackRecord {
  token: string;
  ownerHash: string;
  expiresAt: string;
  revoked: boolean;
  /** null once the page is turned off. */
  pack: Pack | null;
}
interface PackRow {
  token: string;
  owner_hash: string;
  expires_at: string;
  revoked: boolean;
  pack: Pack | null;
}

export const PACK_DAYS = 365;
const DAY = 86_400_000;
/** An expired page can still be renewed for this long. The same number is in 0007_handover_packs.sql. */
const KEEP_AFTER_EXPIRY_MS = 30 * DAY;
const PURGE_INTERVAL_MS = 60 * 60 * 1000;
const MAX_IN_MEMORY = 1000;

const g = globalThis as unknown as { __briefreadyPacks?: Map<string, PackRecord>; __briefreadyPacksPurged?: number };
const memory = (g.__briefreadyPacks ??= new Map());

/** The database is there but migration 0007 has not been run. */
export class PackTableMissing extends Error {}

function fail(e: { code?: string; message?: string }): never {
  if (e.code === "PGRST205" || e.code === "42P01" || e.code === "42501") {
    console.warn("[handover] run supabase/migrations/0007_handover_packs.sql:", e.code);
    throw new PackTableMissing();
  }
  throw new Error(`[handover] ${e.code ?? "db"}: ${e.message ?? "database error"}`);
}

const yearFrom = (now: number) => new Date(now + PACK_DAYS * DAY).toISOString();

export async function purgeExpiredPacks(now = Date.now()): Promise<void> {
  const before = now - KEEP_AFTER_EXPIRY_MS;
  purgeExpiredFromMap(memory, before);
  const { error } = (await createAdminClient()?.from("handover_packs").delete().lt("expires_at", new Date(before).toISOString())) ?? {};
  if (error) console.warn("[handover] could not delete expired pages:", error.code ?? "");
}

async function maybePurge(now = Date.now()) {
  if (now - (g.__briefreadyPacksPurged ?? 0) < PURGE_INTERVAL_MS) return;
  g.__briefreadyPacksPurged = now;
  await purgeExpiredPacks(now);
}

export async function createPack(pack: Pack): Promise<{ token: string; ownerKey: string; expiresAt: string }> {
  await maybePurge();
  const token = randomBytes(24).toString("base64url"); // 192 bits
  const ownerKey = randomBytes(24).toString("base64url");
  const rec: PackRecord = { token, ownerHash: createHash("sha256").update(ownerKey).digest("hex"), expiresAt: yearFrom(Date.now()), revoked: false, pack };
  const admin = createAdminClient();
  if (admin) {
    const { error } = await admin.from("handover_packs").insert({ token, owner_hash: rec.ownerHash, expires_at: rec.expiresAt, pack });
    if (error) fail(error);
  } else {
    if (memory.size >= MAX_IN_MEMORY) memory.delete(memory.keys().next().value as string);
    memory.set(token, rec);
  }
  return { token, ownerKey, expiresAt: rec.expiresAt };
}

/** The page as stored, working or not. Only for its owner: visitors go through `openPack`. */
export async function findPack(token: string): Promise<PackRecord | undefined> {
  if (!token || token.length > 64) return undefined;
  const admin = createAdminClient();
  if (!admin) return memory.get(token);
  const { data, error } = await admin.from("handover_packs").select("token, owner_hash, expires_at, revoked, pack").eq("token", token).maybeSingle();
  if (error) fail(error);
  const row = data as PackRow | null;
  return row ? { token: row.token, ownerHash: row.owner_hash, expiresAt: row.expires_at, revoked: row.revoked, pack: row.pack } : undefined;
}

/** Puts in the newest content, and with `renew` a new year. A page that was turned off stays off (null). */
export async function updatePack(token: string, pack: Pack, renew: boolean): Promise<{ expiresAt: string } | null> {
  const expiry = renew ? { expires_at: yearFrom(Date.now()) } : {};
  const admin = createAdminClient();
  if (admin) {
    const { data, error } = await admin
      .from("handover_packs")
      .update({ pack, ...expiry, updated_at: new Date().toISOString() })
      .eq("token", token)
      .eq("revoked", false)
      .select("expires_at")
      .maybeSingle();
    if (error) fail(error);
    return data ? { expiresAt: (data as { expires_at: string }).expires_at } : null;
  }
  const rec = memory.get(token);
  if (!rec || rec.revoked) return null;
  rec.pack = pack;
  if (renew) rec.expiresAt = yearFrom(Date.now());
  return { expiresAt: rec.expiresAt };
}

/** Turns the page off for good and removes its content. The empty marker lets visitors see that it was turned off. */
export async function closePack(token: string): Promise<void> {
  const admin = createAdminClient();
  if (admin) {
    const { error } = await admin.from("handover_packs").update({ revoked: true, pack: null }).eq("token", token);
    if (error) fail(error);
    return;
  }
  const rec = memory.get(token);
  if (rec) Object.assign(rec, { revoked: true, pack: null });
}

export async function openPack(token: string): Promise<{ status: "ok"; pack: Pack } | { status: "missing" | "revoked" | "expired" }> {
  const rec = await findPack(token);
  await maybePurge();
  if (!rec) return { status: "missing" };
  if (rec.revoked || !rec.pack) return { status: "revoked" };
  return deadReason(rec) ? { status: "expired" } : { status: "ok", pack: rec.pack };
}

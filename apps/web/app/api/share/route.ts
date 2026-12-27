import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { DEFAULT_EXPIRY_DAYS, MAX_SHARE_QUESTIONS } from "@/lib/engine";
import { clientIp } from "@/lib/http";
import { allowCreateShare, clearShare, createShare, deadReason, find, isOwner, revoke } from "@/lib/share/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const Question = z.object({
  id: z.string().max(20),
  nodeId: z.string().max(60),
  label: z.string().max(120),
  topic: z.string().max(20),
  text: z.string().max(400),
});

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    questions: z.array(Question).min(1).max(MAX_SHARE_QUESTIONS),
    fromName: z.string().max(60).default(""),
    expiryDays: z.number().int().min(1).max(60).default(DEFAULT_EXPIRY_DAYS),
  }),
  z.object({ action: z.literal("revoke"), token: z.string().max(64), ownerKey: z.string().max(64) }),
  z.object({ action: z.literal("clear"), token: z.string().max(64), ownerKey: z.string().max(64) }),
  z.object({ action: z.literal("poll"), token: z.string().max(64), ownerKey: z.string().max(64) }),
]);

/** Owner side of share links: create, revoke, poll for answers, and clear them once collected (the owner key proves it is the creator). */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  const b = parsed.data;

  if (b.action === "create") {
    let who = `ip:${clientIp(req)}`;
    const supabase = await createClient();
    if (supabase) {
      const userId = (await supabase.auth.getUser()).data.user?.id ?? null;
      if (!userId) return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
      who = `user:${userId}`;
    }
    if (!allowCreateShare(who)) {
      return NextResponse.json({ ok: false, reason: "rate_limited" }, { status: 429 });
    }
    const r = await createShare({ questions: b.questions as never, fromName: b.fromName, expiryDays: b.expiryDays });
    return NextResponse.json({ ok: true, ...r });
  }

  const rec = await find(b.token);
  if (!rec) return NextResponse.json({ ok: false, reason: "missing" });
  if (!isOwner(rec, b.ownerKey)) return NextResponse.json({ ok: false, reason: "forbidden" }, { status: 403 });

  if (b.action === "revoke") {
    return NextResponse.json({ ok: true, submissions: await revoke(b.token) });
  }
  if (b.action === "clear") {
    const cleared = await clearShare(b.token);
    return NextResponse.json({ ok: cleared, reason: cleared ? undefined : "still_active" });
  }
  // a dead link still hands over what the client sent while it worked
  const reason = deadReason(rec);
  return NextResponse.json(reason ? { ok: false, reason, submissions: rec.submissions } : { ok: true, submissions: rec.submissions });
}

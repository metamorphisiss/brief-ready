import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { PackSchema } from "@/lib/handover/schema";
import { closePack, createPack, findPack, PackTableMissing, updatePack } from "@/lib/handover/server";
import { clientIp } from "@/lib/http";
import { allowCreateShare, isOwner } from "@/lib/share/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const key = z.string().min(1).max(64);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), pack: PackSchema }),
  z.object({ action: z.literal("update"), token: key, ownerKey: key, pack: PackSchema, renew: z.boolean().default(false) }),
  z.object({ action: z.literal("close"), token: key, ownerKey: key }),
]);

const no = (reason: string, status = 200) => NextResponse.json({ ok: false, reason }, { status });

/** Owner side of handover pages: create, update or renew, and turn off (the owner key proves it is the creator). */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("bad_request", 400);
  const b = parsed.data;

  try {
    if (b.action === "create") {
      let who = `ip:${clientIp(req)}`;
      const supabase = await createClient();
      if (supabase) {
        const userId = (await supabase.auth.getUser()).data.user?.id;
        if (!userId) return no("unauthorized", 401);
        who = `user:${userId}`;
      }
      if (!allowCreateShare(`handover:${who}`)) return no("rate_limited", 429);
      return NextResponse.json({ ok: true, ...(await createPack(b.pack)) });
    }

    const rec = await findPack(b.token);
    if (!rec) return no("missing");
    if (!isOwner(rec, b.ownerKey)) return no("forbidden", 403);
    if (b.action === "close") {
      await closePack(b.token);
      return NextResponse.json({ ok: true });
    }
    const saved = await updatePack(b.token, b.pack, b.renew);
    return saved ? NextResponse.json({ ok: true, ...saved }) : no("revoked");
  } catch (e) {
    if (e instanceof PackTableMissing) return no("not_set_up", 503);
    throw e;
  }
}

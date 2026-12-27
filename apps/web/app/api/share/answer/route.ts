import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkAnswers } from "@/lib/engine";
import { clientIp } from "@/lib/http";
import { addSubmission, allowSubmission, lookup } from "@/lib/share/server";

export const runtime = "nodejs";

const Body = z.object({
  token: z.string().max(64),
  answers: z.array(z.object({ questionId: z.string().max(20), text: z.string().max(6000) })).max(20),
  /** Honeypot: a real person never fills this in. */
  website: z.string().max(200).optional(),
});

/** Public: a client answers the questions on their link. No sign-in; the token is the key. */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  const { token, answers, website } = parsed.data;

  if (website) return NextResponse.json({ ok: true }); // a bot: say thanks, store nothing

  const found = await lookup(token);
  if (found.status !== "ok") return NextResponse.json({ ok: false, reason: found.status }, { status: 410 });

  const ip = clientIp(req);
  if (!allowSubmission(token, ip)) return NextResponse.json({ ok: false, reason: "rate_limited" }, { status: 429 });

  const checked = checkAnswers(found.share.questions, answers);
  if (!checked.ok) return NextResponse.json({ ok: false, reason: checked.reason }, { status: 422 });

  const saved = await addSubmission(found.share, checked.answers);
  if (!saved) return NextResponse.json({ ok: false, reason: "revoked" }, { status: 410 });
  return NextResponse.json({ ok: true });
}

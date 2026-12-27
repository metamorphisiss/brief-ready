import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildReadRequest, buildWriteRequest, findLeftoverIdentifiers, negotiatorChain, parseRead, parseWrite } from "@/lib/engine";
import { runHosted } from "@/lib/ai/hosted";

export const runtime = "nodejs";

const label = z.string().max(120);
const Body = z.discriminatedUnion("task", [
  z.object({
    task: z.literal("read"),
    allowTraining: z.boolean().optional(),
    input: z.object({ message: z.string().min(1).max(6000), items: z.array(z.object({ id: z.string().max(60), label })).max(40) }),
  }),
  z.object({
    task: z.literal("write"),
    allowTraining: z.boolean().optional(),
    input: z.object({
      message: z.string().max(6000),
      approach: z.enum(["cut", "discount", "hold"]),
      removed: z.array(label).max(40),
      covers: z.array(label).max(40),
      extras: z.array(label).max(20),
      gaps: z.array(z.enum(["CLIENT", "OLD_PRICE", "NEW_PRICE", "NEW_DATE", "MY_NAME"])).max(5),
      tone: z.enum(["friendly", "neutral", "formal"]),
      language: z.enum(["english", "hinglish"]),
      channel: z.enum(["whatsapp", "email", "slack"]),
      tweak: z.string().max(300).optional(),
      previous: z.string().max(2000).optional(),
    }),
  }),
]);

/**
 * Helps answer a client who wants a lower price. Two fixed jobs: read their message, or write the reply.
 * The browser hides names and every number first and fills in the prices afterwards, so no amount reaches this route.
 */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  const body = parsed.data;

  // second privacy gate, independent of the browser's
  if (findLeftoverIdentifiers(JSON.stringify(body.input)).length) {
    return NextResponse.json({ ok: false, reason: "leak" }, { status: 422 });
  }
  const shared = { allowTraining: body.allowTraining, order: negotiatorChain };
  return body.task === "read"
    ? runHosted(req, { ...shared, request: buildReadRequest(body.input), parse: parseRead })
    : runHosted(req, { ...shared, request: buildWriteRequest(body.input), parse: parseWrite });
}

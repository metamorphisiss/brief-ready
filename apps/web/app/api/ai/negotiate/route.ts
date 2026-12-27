import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildCompareRequest, buildExtraReplyRequest, buildReadRequest, buildWriteRequest, findLeftoverIdentifiers, GAPS, negotiatorChain, parseCompare, parseRead, parseWrite } from "@/lib/engine";
import { runHosted } from "@/lib/ai/hosted";

export const runtime = "nodejs";

const label = z.string().max(120);
const id = z.string().max(60);
const reply = {
  message: z.string().max(6000),
  gaps: z.array(z.enum(GAPS)).max(GAPS.length),
  tone: z.enum(["friendly", "neutral", "formal"]),
  language: z.enum(["english", "hinglish"]),
  channel: z.enum(["whatsapp", "email", "slack"]),
  tweak: z.string().max(300).optional(),
  previous: z.string().max(2000).optional(),
};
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
      ...reply,
      approach: z.enum(["cut", "discount", "hold"]),
      removed: z.array(label).max(40),
      covers: z.array(label).max(40),
      extras: z.array(label).max(20),
    }),
  }),
  z.object({
    task: z.literal("compare"),
    allowTraining: z.boolean().optional(),
    input: z.object({
      message: z.string().min(1).max(6000),
      agreed: z.array(z.object({ id, label, said: z.string().max(400).optional() })).max(60),
      leftOut: z.array(z.object({ id, label })).max(40),
      kinds: z.array(z.object({ id, label })).max(60),
    }),
  }),
  z.object({
    task: z.literal("extra"),
    allowTraining: z.boolean().optional(),
    input: z.object({ ...reply, charge: z.array(label).max(20), time: z.array(label).max(20), free: z.array(label).max(20), included: z.array(label).max(20) }),
  }),
]);

/**
 * Helps answer a client who wants a lower price, or more work than was agreed. Four fixed jobs: read or compare their message, or write the reply.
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
  switch (body.task) {
    case "read":
      return runHosted(req, { ...shared, request: buildReadRequest(body.input), parse: parseRead });
    case "write":
      return runHosted(req, { ...shared, request: buildWriteRequest(body.input), parse: parseWrite });
    case "compare":
      // small model first, as for the brief check: it compared better than the large one
      return runHosted(req, { allowTraining: body.allowTraining, request: buildCompareRequest(body.input), parse: parseCompare });
    case "extra":
      return runHosted(req, { ...shared, request: buildExtraReplyRequest(body.input), parse: parseWrite });
  }
}

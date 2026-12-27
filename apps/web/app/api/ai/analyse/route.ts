import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildAiRequest, cacheKeyInput, findLeftoverIdentifiers, type AiPayload } from "@/lib/engine";
import { runHosted } from "@/lib/ai/hosted";
import { cacheGet, cachePut, sha256 } from "@/lib/ai/server";

export const runtime = "nodejs";

const Body = z.object({
  /** The user ticked "allow providers that may use my data to improve their products". */
  allowTraining: z.boolean().optional(),
  projectType: z.enum(["informational", "ecommerce"]),
  payload: z.object({
    messages: z
      .array(z.object({ id: z.string().max(40), role: z.enum(["client", "me", "unknown"]), text: z.string().max(6000) }))
      .min(1)
      .max(200),
    points: z
      .array(z.object({ id: z.string().max(60), label: z.string().max(120), settledBy: z.string().max(160) }))
      .min(1)
      .max(80),
  }),
});

/**
 * Hosted AI step. The browser sends only the masked payload; this route adds the fixed system prompt (it will not run
 * arbitrary prompts), checks the payload again for identifiers, applies the per-user cap, tries the free chain in
 * order and returns the raw model output. The browser validates it against the original text. Nothing is logged but counts.
 */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  const { payload, projectType, allowTraining } = parsed.data as { payload: AiPayload; projectType: "informational" | "ecommerce"; allowTraining?: boolean };

  // second privacy gate, independent of the browser's
  if (findLeftoverIdentifiers(JSON.stringify(payload)).length) {
    return NextResponse.json({ ok: false, reason: "leak" }, { status: 422 });
  }

  const key = sha256(cacheKeyInput(JSON.stringify(payload), projectType));
  return runHosted(req, {
    request: buildAiRequest(payload, projectType),
    allowTraining,
    saved: { get: () => cacheGet(key), put: (v) => cachePut(key, v) },
  });
}

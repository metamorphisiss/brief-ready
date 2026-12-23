import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  allowTrainingFromEnv, buildAiRequest, cacheKeyInput, chainFromEnv, findLeftoverIdentifiers, hasCredentials, routeAi, userDailyCapFromEnv,
  type AiPayload, type FetchLike,
} from "@/lib/engine";
import { clientIp } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";
import { cacheGet, cachePut, newAnonId, refundUserCredit, sha256, store, takeUserCredit } from "@/lib/ai/server";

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

const timeoutFetch: FetchLike = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(12_000) });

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

  const links = chainFromEnv(process.env);
  if (!links.some((l) => l.enabled && hasCredentials(l))) {
    return NextResponse.json({ ok: false, reason: "no_links", attempts: [] });
  }

  // who is asking: require sign-in when Supabase is configured; in preview mode key by IP (or anon cookie)
  let userId: string | null = null;
  const supabase = await createClient();
  if (supabase) {
    userId = (await supabase.auth.getUser()).data.user?.id ?? null;
    if (!userId) return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  let anon = req.cookies.get("br_anon")?.value;
  const newAnon = !userId && !anon;
  if (newAnon) anon = newAnonId();
  const ip = clientIp(req);
  const who = userId ?? (ip !== "unknown" ? `ip:${ip}` : `anon:${anon}`);

  const cap = userDailyCapFromEnv(process.env);
  const credit = await takeUserCredit(who, cap);
  const withCookie = (res: NextResponse) => {
    if (newAnon) res.cookies.set("br_anon", anon!, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
    return res;
  };
  if (!credit.ok) return withCookie(NextResponse.json({ ok: false, reason: "user_cap", cap }, { status: 429 }));

  const key = sha256(cacheKeyInput(JSON.stringify(payload), projectType));
  const hit = cacheGet(key);
  if (hit) return withCookie(NextResponse.json({ ok: true, output: hit.output, provider: hit.provider, cached: true, used: credit.used, cap }));

  const result = await routeAi({
    links,
    fetch: timeoutFetch,
    state: store.router,
    request: buildAiRequest(payload, projectType),
    // both the operator (env) and the user must opt in before a provider that may train on content is used
    allowTraining: allowTrainingFromEnv(process.env) && allowTraining === true,
  });

  if (!result.ok) {
    await refundUserCredit(who); // a failed analysis does not use up the user's allowance
    return withCookie(
      NextResponse.json({ ok: false, reason: result.reason, attempts: result.attempts.map((a) => ({ label: a.label, outcome: a.outcome })) }),
    );
  }
  cachePut(key, { output: result.output, provider: result.link });
  return withCookie(NextResponse.json({ ok: true, output: result.output, provider: result.link, cached: false, used: credit.used, cap }));
}

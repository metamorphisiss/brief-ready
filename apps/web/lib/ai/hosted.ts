import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { allowTrainingFromEnv, chainFromEnv, hasCredentials, routeAi, userDailyCapFromEnv, type FetchLike, type Link, type RouteOptions } from "@/lib/engine";
import { aiCapFor } from "@/lib/demoAccount";
import { clientIp } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";
import { newAnonId, refundUserCredit, store, takeUserCredit } from "@/lib/ai/server";

const timeoutFetch: FetchLike = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(12_000) });

type Saved<T> = { output: T; provider: { id: string; label: string; model: string } };

/**
 * The part every hosted AI step shares: who is asking, their daily allowance, the free chain, and the refund when it fails.
 * Callers check the payload for identifiers and build the request, so no route can run a prompt of the caller's own.
 */
export async function runHosted<T>(
  req: NextRequest,
  o: Pick<RouteOptions<T>, "request" | "parse"> & {
    /** The user ticked "allow providers that may use my data to improve their products". */
    allowTraining?: boolean;
    order?: (links: Link[]) => Link[];
    saved?: { get: () => Saved<T> | null; put: (v: Saved<T>) => void };
  },
): Promise<NextResponse> {
  const links = chainFromEnv(process.env);
  if (!links.some((l) => l.enabled && hasCredentials(l))) {
    return NextResponse.json({ ok: false, reason: "no_links", attempts: [] });
  }

  // who is asking: require sign-in when Supabase is configured; in preview mode key by IP (or anon cookie)
  let userId: string | null = null;
  let email: string | undefined;
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    userId = data.user?.id ?? null;
    email = data.user?.email;
    if (!userId) return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  let anon = req.cookies.get("br_anon")?.value;
  const newAnon = !userId && !anon;
  if (newAnon) anon = newAnonId();
  const ip = clientIp(req);
  const who = userId ?? (ip !== "unknown" ? `ip:${ip}` : `anon:${anon}`);

  const cap = aiCapFor(email, userDailyCapFromEnv(process.env));
  const credit = await takeUserCredit(who, cap);
  const withCookie = (res: NextResponse) => {
    if (newAnon) res.cookies.set("br_anon", anon!, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
    return res;
  };
  if (!credit.ok) return withCookie(NextResponse.json({ ok: false, reason: "user_cap", cap }, { status: 429 }));

  const hit = o.saved?.get();
  if (hit) return withCookie(NextResponse.json({ ok: true, output: hit.output, provider: hit.provider, cached: true, used: credit.used, cap }));

  const result = await routeAi<T>({
    links: o.order ? o.order(links) : links,
    fetch: timeoutFetch,
    state: store.router,
    request: o.request,
    parse: o.parse,
    // both the operator (env) and the user must opt in before a provider that may train on content is used
    allowTraining: allowTrainingFromEnv(process.env) && o.allowTraining === true,
  });

  if (!result.ok) {
    await refundUserCredit(who); // a failed call does not use up the user's allowance
    return withCookie(
      NextResponse.json({ ok: false, reason: result.reason, attempts: result.attempts.map((a) => ({ label: a.label, outcome: a.outcome })) }),
    );
  }
  o.saved?.put({ output: result.output, provider: result.link });
  return withCookie(NextResponse.json({ ok: true, output: result.output, provider: result.link, cached: false, used: credit.used, cap }));
}

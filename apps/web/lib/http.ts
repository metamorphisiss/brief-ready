import type { NextRequest } from "next/server";

/**
 * Best-effort client address for rate limiting.
 * Prefers single-IP headers set by common reverse proxies; otherwise uses the rightmost
 * X-Forwarded-For entry (appended by the nearest proxy) rather than the spoofable leftmost one.
 */
export function clientIp(req: NextRequest): string {
  const direct =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-vercel-forwarded-for") ??
    req.headers.get("x-real-ip");
  if (direct) return direct.split(",")[0].trim() || "unknown";
  const xff = req.headers.get("x-forwarded-for");
  if (!xff) return "unknown";
  const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : "unknown";
}

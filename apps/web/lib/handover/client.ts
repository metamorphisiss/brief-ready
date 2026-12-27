import type { Pack } from "@/lib/handover/pack";

export type HandoverRef = { token: string; ownerKey: string };
interface Reply {
  ok: boolean;
  reason?: string;
  token?: string;
  ownerKey?: string;
  expiresAt?: string;
}

async function ask(body: object): Promise<Reply> {
  try {
    const res = await fetch("/api/handover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await res.json()) as Reply;
  } catch {
    return { ok: false, reason: "offline" };
  }
}

export const createHandover = (pack: Pack) => ask({ action: "create", pack });
export const updateHandover = (ref: HandoverRef, pack: Pack, renew = false) => ask({ action: "update", token: ref.token, ownerKey: ref.ownerKey, pack, renew });

/** Turns the page off and empties it. True only when the server confirms that it no longer opens. */
export async function closeHandover(ref: HandoverRef): Promise<boolean> {
  const r = await ask({ action: "close", token: ref.token, ownerKey: ref.ownerKey });
  return r.ok || r.reason === "missing";
}

/** Turns off the handover page of every project that has one. `onClosed` runs for each page that is off. */
export async function closeHandovers<P extends { handover?: { link?: HandoverRef } }>(
  projects: P[],
  onClosed?: (project: P, token: string) => void,
): Promise<{ failed: number; closed: number }> {
  const done = await Promise.all(
    projects.flatMap((p) => {
      const link = p.handover?.link;
      if (!link) return [];
      return [closeHandover(link).then((off) => {
        if (off) onClosed?.(p, link.token);
        return off;
      })];
    }),
  );
  const closed = done.filter(Boolean).length;
  return { failed: done.length - closed, closed };
}

export function failureText(reason?: string): string {
  if (reason === "offline") return "Could not reach the server. Try again.";
  if (reason === "unauthorized") return "Log in again, then try once more.";
  if (reason === "rate_limited") return "That is a lot of links in one hour. Try again later.";
  if (reason === "not_set_up") return "Handover pages are not set up on this server yet. The database needs migration 0007.";
  return "That did not work. Try again.";
}

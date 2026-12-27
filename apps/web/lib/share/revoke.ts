import type { ShareAnswer } from "@/lib/engine";

export type Sub = { id: string; at: string; answers: ShareAnswer[] };
type Reply = { ok: boolean; reason?: string; submissions?: Sub[] };

/** Reasons the server gives when there is no working link left to turn off. */
const ALREADY_OFF = ["revoked", "expired", "missing"];

async function ask(action: "revoke" | "clear", token: string, ownerKey: string): Promise<Reply> {
  const res = await fetch("/api/share", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, token, ownerKey }),
  });
  return (await res.json()) as Reply;
}

/** Empties a dead link on the server. Call it only once the answers are saved here. */
export async function clearShareLink(token: string, ownerKey: string): Promise<void> {
  try {
    await ask("clear", token, ownerKey);
  } catch {
    // nothing is lost: the server deletes the link by itself later
  }
}

/**
 * Turns a client link off. `keep` gets the answers on it, to save them before the server clears its copy.
 * True only when the server confirms that the link no longer works.
 */
export async function revokeShareLink(token: string, ownerKey: string, keep: (subs: Sub[]) => void): Promise<boolean> {
  let body: Reply;
  try {
    body = await ask("revoke", token, ownerKey);
  } catch {
    return false; // offline, or the server failed: the link may still work
  }
  if (!body.ok) return ALREADY_OFF.includes(body.reason ?? "");
  keep(body.submissions ?? []);
  await clearShareLink(token, ownerKey);
  return true;
}

export type ShareRef = {
  token: string;
  ownerKey: string;
  revoked?: boolean;
  inactiveReason?: "revoked" | "expired" | "missing";
};

/**
 * Turns off and empties every client link belonging to `projects` that may still exist on the server.
 * Links already marked `"missing"` are skipped; links already marked revoked get a best-effort clear.
 * `keep` gets the answers on a link before the server's copy is cleared, and `onClosed` runs once it is off:
 * another link may fail, and then the projects stay.
 */
export async function closeShareLinks<P extends { share?: ShareRef }>(
  projects: P[],
  hooks: { keep?: (project: P, subs: Sub[]) => void; onClosed?: (project: P, token: string) => void } = {},
): Promise<{ failed: number; closed: number }> {
  let failed = 0;
  let closed = 0;
  await Promise.all(
    projects.map(async (p) => {
      const s = p.share;
      if (!s || s.inactiveReason === "missing") return;
      if (s.revoked) {
        await clearShareLink(s.token, s.ownerKey);
        return;
      }
      const off = await revokeShareLink(s.token, s.ownerKey, (subs) => hooks.keep?.(p, subs));
      if (off) {
        closed++;
        hooks.onClosed?.(p, s.token);
      } else failed++;
    }),
  );
  return { failed, closed };
}

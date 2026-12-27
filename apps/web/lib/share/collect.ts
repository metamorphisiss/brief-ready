import { ingestSubmission, markShareInactive, readProjects, type Project } from "@/lib/projects";
import { clearShareLink, type Sub } from "@/lib/share/revoke";

/** Whether the project's client link may still have answers to collect. */
export const isOpen = (share: Project["share"]) => Boolean(share && !share.revoked && !share.inactiveReason);

/**
 * Fetches the answers on one client link and adds the new ones to its project. Returns how many were new.
 * A dead link still hands over what it holds; only then is it marked as finished and emptied on the server.
 */
export async function collectAnswers(id: string, token: string, ownerKey: string): Promise<number> {
  const res = await fetch("/api/share", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "poll", token, ownerKey }),
  });
  const body = (await res.json()) as { ok: boolean; reason?: string; submissions?: Sub[] };
  const subs = body.submissions ?? [];
  let added = 0;
  for (const s of subs) if (ingestSubmission(id, s)) added++;

  if (!body.ok && (body.reason === "missing" || body.reason === "expired" || body.reason === "revoked")) {
    markShareInactive(id, token, body.reason);
    // the project may have been deleted, or the account changed, while we waited: then the server keeps its copy
    const share = readProjects().find((p) => p.id === id)?.share;
    if (body.reason !== "missing" && share?.token === token && subs.every((s) => share.ingested.includes(s.id))) await clearShareLink(token, ownerKey);
  }
  return added;
}

/** Collects from every project with an open link, one after the other. */
export async function collectAll(): Promise<{ id: string; name: string; count: number }[]> {
  const found: { id: string; name: string; count: number }[] = [];
  for (const { id, name, share } of readProjects()) {
    if (!share || !isOpen(share)) continue;
    try {
      const count = await collectAnswers(id, share.token, share.ownerKey);
      if (count) found.push({ id, name, count });
    } catch {
      // offline or a server problem: the answers stay there for the next visit
    }
  }
  return found;
}

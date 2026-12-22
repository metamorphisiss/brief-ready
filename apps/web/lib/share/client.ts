"use client";

import { useEffect, useRef } from "react";
import type { ShareAnswer } from "@/lib/engine";
import { ingestSubmission, setShare, type Project } from "@/lib/projects";

type Sub = { id: string; at: string; answers: ShareAnswer[] };

/**
 * Checks the project's client link for new answers every few seconds while the project is open, and adds each as a
 * reply from the client. Polling is what the preview build uses; with Supabase this becomes a realtime subscription.
 */
export function useSharePolling(project: Project | undefined, onNew: (count: number) => void) {
  const share = project?.share;
  const id = project?.id;
  const cb = useRef(onNew);
  useEffect(() => {
    cb.current = onNew;
  });

  const token = share && !share.revoked ? share.token : null;
  const ownerKey = share?.ownerKey;
  useEffect(() => {
    if (!id || !token || !ownerKey) return;
    let stop = false;
    async function tick() {
      try {
        const res = await fetch("/api/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "poll", token, ownerKey }),
        });
        const body = (await res.json()) as { ok: boolean; reason?: string; submissions?: Sub[] };
        if (stop) return;
        if (!body.ok) {
          // the link is gone on the server (revoked, expired or the preview server restarted)
          if (body.reason === "missing" || body.reason === "expired" || body.reason === "revoked") {
            const cur = project?.share;
            if (cur) setShare(id!, { ...cur, revoked: true });
          }
          return;
        }
        let n = 0;
        for (const s of body.submissions ?? []) if (ingestSubmission(id!, s)) n++;
        if (n) cb.current(n);
      } catch {
        // offline: try again next time
      }
    }
    void tick();
    const t = setInterval(tick, 6000);
    return () => {
      stop = true;
      clearInterval(t);
    };
    // project is read only for the share record when the server says it is gone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, token, ownerKey]);
}

export async function createShareLink(input: { questions: unknown[]; fromName: string; expiryDays: number }) {
  const res = await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", ...input }) });
  return (await res.json()) as { ok: boolean; token?: string; ownerKey?: string; expiresAt?: string; reason?: string };
}

export async function revokeShareLink(token: string, ownerKey: string) {
  await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revoke", token, ownerKey }) }).catch(() => {});
}

"use client";

import { useEffect, useRef } from "react";
import { useProjects, type Project } from "@/lib/projects";
import { collectAll, collectAnswers, isOpen } from "@/lib/share/collect";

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

  const token = share && isOpen(share) ? share.token : null;
  const ownerKey = share?.ownerKey;
  useEffect(() => {
    if (!id || !token || !ownerKey) return;
    let stop = false;
    async function tick() {
      try {
        const n = await collectAnswers(id!, token!, ownerKey!);
        if (n && !stop) cb.current(n);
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
  }, [id, token, ownerKey]);
}

/** On Home: collects the answers of every project once, so none is missed because its project was not opened. */
export function useCollectAll(onNew: (message: string) => void) {
  const projects = useProjects();
  const cb = useRef(onNew);
  useEffect(() => {
    cb.current = onNew;
  });
  // runs again only when a link is added, for example when the account's copy comes in
  const links = (projects ?? []).filter((p) => isOpen(p.share)).map((p) => p.share!.token).sort().join();
  const asked = useRef(new Set<string>());
  useEffect(() => {
    const fresh = links.split(",").filter((t) => t && !asked.current.has(t));
    if (!fresh.length) return;
    for (const t of fresh) asked.current.add(t);
    void collectAll().then((found) => {
      const n = found.reduce((t, f) => t + f.count, 0);
      if (n) cb.current(`${n} new ${n === 1 ? "answer" : "answers"} from ${found.map((f) => f.name).join(", ")}`);
    });
  }, [links]);
}

export async function createShareLink(input: { questions: unknown[]; fromName: string; expiryDays: number }) {
  const res = await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", ...input }) });
  return (await res.json()) as { ok: boolean; token?: string; ownerKey?: string; expiresAt?: string; reason?: string };
}

"use client";

import { useLayoutEffect, type ReactNode } from "react";
import { setAccount } from "@/lib/account";
import { adoptOldProjects } from "@/lib/projects";
import { projectsRemote } from "@/lib/supabase/projects";
import { connectSync, disconnectSync, syncNow } from "@/lib/sync";

/** The account is set while rendering, so it is in place before any child reads saved projects. */
export function AccountScope({ id, children }: { id: string | null; children: ReactNode }) {
  setAccount(id);

  useLayoutEffect(() => {
    const remote = id ? projectsRemote(id) : null;
    if (!remote) return;
    adoptOldProjects();
    connectSync(remote);
    void syncNow();
    // coming back to the tab, or back online: fetch what other devices saved and send anything waiting
    const again = () => {
      if (document.visibilityState === "visible") void syncNow();
    };
    window.addEventListener("focus", again);
    window.addEventListener("online", again);
    return () => {
      window.removeEventListener("focus", again);
      window.removeEventListener("online", again);
      disconnectSync();
    };
  }, [id]);

  return children;
}

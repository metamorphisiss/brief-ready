"use client";

import { useLayoutEffect, type ReactNode } from "react";
import { setAccount } from "@/lib/account";
import { adoptOldProjects } from "@/lib/projects";
import { projectsRemote } from "@/lib/supabase/projects";
import { connectSync, disconnectSync, syncNow } from "@/lib/sync";

/** The account is set while rendering, so it is in place before any child reads saved projects. */
export function AccountScope({ id, shared = false, children }: { id: string | null; /** The public demo login: everyone sees what is in it. */ shared?: boolean; children: ReactNode }) {
  setAccount(id);

  useLayoutEffect(() => {
    const remote = id ? projectsRemote(id) : null;
    if (!remote) return;
    if (!shared) adoptOldProjects(); // projects already in this browser must not end up in front of everyone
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
  }, [id, shared]);

  return children;
}

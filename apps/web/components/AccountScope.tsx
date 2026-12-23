"use client";

import type { ReactNode } from "react";
import { setAccount } from "@/lib/account";

/** Set while rendering, so it is in place before any child reads saved projects. */
export function AccountScope({ id, children }: { id: string | null; children: ReactNode }) {
  setAccount(id);
  return children;
}

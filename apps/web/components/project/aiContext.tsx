"use client";

import { createContext, useContext } from "react";
import type { NodeResult } from "@/lib/engine";

/** Points the AI changed in the latest check. Cards pulse once and carry a small "found by AI" tag. */
export const AiChangedContext = createContext<Set<string>>(new Set());

export const usePulse = (id: string) => (useContext(AiChangedContext).has(id) ? "ai-pulse" : "");

export function AiTag({ n }: { n: NodeResult }) {
  if (!n.fromAi) return null;
  return (
    <span title="Found by AI, and the quote was checked against the original" className="rounded-chip border border-ink/20 bg-white/70 px-1.5 py-0.5 font-mono text-[0.875rem] font-semibold tracking-[0.06em] uppercase">
      AI · checked
    </span>
  );
}

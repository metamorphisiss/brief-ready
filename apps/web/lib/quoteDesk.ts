"use client";

import { useSyncExternalStore } from "react";
import { accountKey } from "@/lib/account";
import type { Project } from "@/lib/projects";

/** What is on the New quote page. Kept in this browser until it becomes a project or is cleared, so a reload does not lose it. */
export interface QuoteDesk {
  text: string;
  client: string;
  /** The priced quote, once there is one. */
  draft: Project | null;
}

const KEY = "briefready.quote.v1";
const EMPTY: QuoteDesk = { text: "", client: "", draft: null };
let cache: QuoteDesk | null = null;
let cacheKey = "";
const listeners = new Set<() => void>();

export function readQuoteDesk(): QuoteDesk {
  if (cache && cacheKey === accountKey(KEY)) return cache;
  cacheKey = accountKey(KEY);
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey) ?? "{}") as Partial<QuoteDesk>;
    cache = { ...EMPTY, ...saved, draft: saved.draft?.pastes?.length ? saved.draft : null };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

export function setQuoteDesk(patch: Partial<QuoteDesk>) {
  cache = { ...readQuoteDesk(), ...patch };
  try {
    localStorage.setItem(cacheKey, JSON.stringify(cache));
  } catch {
    // storage full or blocked: keep it in memory
  }
  listeners.forEach((l) => l());
}

export function clearQuoteDesk() {
  cache = EMPTY;
  cacheKey = accountKey(KEY);
  try {
    localStorage.removeItem(cacheKey);
  } catch {
    // nothing was stored
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export function useQuoteDesk(): QuoteDesk {
  return useSyncExternalStore(subscribe, readQuoteDesk, () => EMPTY);
}

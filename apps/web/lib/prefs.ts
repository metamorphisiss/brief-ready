"use client";

import { useSyncExternalStore } from "react";
import { accountKey } from "@/lib/account";
import { DEFAULT_QUOTE_SETTINGS, type Channel, type MessageTone, type QuoteSettings, type Room } from "@/lib/engine";

export interface Prefs {
  tone: MessageTone;
  channel: Channel;
  /** Signs emails. */
  myName: string;
  /** Added to payment reminders. Stays in this browser, unless the user ticks it on a handover pack. */
  upiId: string;
  /** The most you would take off a quote. Left out until the user sets it. Never shown to a client or sent to an AI. */
  room?: Room;
  /** Rates and defaults for the quote generator. */
  quote: QuoteSettings;
}

const KEY = "briefready.prefs.v1";
const DEFAULTS: Prefs = { tone: "friendly", channel: "whatsapp", myName: "", upiId: "", quote: DEFAULT_QUOTE_SETTINGS };
let cache: Prefs | null = null;
let cacheKey = "";
const listeners = new Set<() => void>();

function read(): Prefs {
  if (cache && cacheKey === accountKey(KEY)) return cache;
  cacheKey = accountKey(KEY);
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey) ?? "{}") as Partial<Prefs>;
    cache = { ...DEFAULTS, ...saved, quote: { ...DEFAULT_QUOTE_SETTINGS, ...(saved.quote ?? {}) } };
  } catch {
    cache = DEFAULTS;
  }
  return cache;
}

export const getPrefs = (): Prefs => read();

export function setPrefs(patch: Partial<Prefs>) {
  cache = { ...read(), ...patch };
  try {
    localStorage.setItem(accountKey(KEY), JSON.stringify(cache));
  } catch {
    // keep working in memory
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}

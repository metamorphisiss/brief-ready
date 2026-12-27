"use client";

import { useSyncExternalStore } from "react";
import { accountKey } from "@/lib/account";
import type { Link } from "@/lib/engine";
import { normalizeOwnPrefs, OWN_DEFAULT_MODELS, switchOwnProvider, updateOwnField, type OwnPrefs, type OwnProvider } from "./ownConfig";

export { OWN_DEFAULT_MODELS, switchOwnProvider, updateOwnField, type OwnPrefs, type OwnProvider };

export type AiMode = "hosted" | "own" | "local" | "off";

export interface AiPrefs {
  mode: AiMode;
  /** Lets providers whose free tier may use content to improve their products take part (hosted chain, Gemini). */
  allowTraining: boolean;
  own: OwnPrefs;
  local: { baseUrl: string; model: string };
}

export const DEFAULT_AI_PREFS: AiPrefs = {
  mode: "hosted",
  allowTraining: false,
  own: { provider: "groq", key: "", model: OWN_DEFAULT_MODELS.groq, baseUrl: "", saved: {} },
  local: { baseUrl: "http://localhost:11434/v1", model: "llama3.1" },
};

const KEY = "briefready.ai.prefs.v1";
let cache: AiPrefs | null = null;
let cacheKey = "";
const listeners = new Set<() => void>();

function read(): AiPrefs {
  if (cache && cacheKey === accountKey(KEY)) return cache;
  cacheKey = accountKey(KEY);
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey) ?? "{}") as Partial<AiPrefs>;
    cache = {
      ...DEFAULT_AI_PREFS,
      ...saved,
      own: normalizeOwnPrefs(saved.own, DEFAULT_AI_PREFS.own),
      local: { ...DEFAULT_AI_PREFS.local, ...saved.local },
    };
  } catch {
    cache = DEFAULT_AI_PREFS;
  }
  return cache;
}

export function getAiPrefs(): AiPrefs {
  return read();
}

export function setAiPrefs(patch: Partial<AiPrefs>) {
  const cur = read();
  cache = {
    ...cur,
    ...patch,
    own: patch.own ? normalizeOwnPrefs({ ...cur.own, ...patch.own, saved: patch.own.saved ?? cur.own.saved }, cur.own) : cur.own,
    local: { ...cur.local, ...patch.local },
  };
  try {
    localStorage.setItem(accountKey(KEY), JSON.stringify(cache));
  } catch {
    // keep working in memory
  }
  listeners.forEach((l) => l());
}

/** Forgets every AI key and goes back to the starting choices. */
export function resetAiPrefs() {
  cache = null;
  try {
    localStorage.removeItem(accountKey(KEY));
  } catch {
    // storage blocked: nothing was saved either
  }
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  // changed in another tab: without this, a deleted key would be saved again from here
  const onStorage = (e: StorageEvent) => {
    if (e.key !== accountKey(KEY)) return;
    cache = null;
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
};

export function useAiPrefs(): AiPrefs {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_AI_PREFS);
}

/** The user's own key as a chain link. Runs in the browser only; the key never goes to our server. */
export function ownLink(p: AiPrefs["own"]): Link {
  const base = { id: `own_${p.provider}`, apiKey: p.key, model: p.model, enabled: true, paid: true } as const;
  switch (p.provider) {
    case "groq":
      return { ...base, label: "Groq (your key)", kind: "openai_compat", baseUrl: "https://api.groq.com/openai/v1", jsonMode: "schema" };
    case "openrouter":
      return { ...base, label: "OpenRouter (your key)", kind: "openai_compat", baseUrl: "https://openrouter.ai/api/v1", jsonMode: "none" };
    case "gemini":
      return { ...base, label: "Gemini (your key)", kind: "gemini" };
    case "anthropic":
      return { ...base, label: "Claude (your key)", kind: "anthropic" };
    case "custom":
      return { ...base, label: "Your endpoint", kind: "openai_compat", baseUrl: p.baseUrl, jsonMode: "object" };
  }
}

/** A model running on the user's own computer (Ollama's OpenAI-compatible endpoint by default). */
export function localLink(p: AiPrefs["local"]): Link {
  return { id: "local", label: "Local model", kind: "openai_compat", baseUrl: p.baseUrl, model: p.model, keyOptional: true, jsonMode: "object", enabled: true };
}

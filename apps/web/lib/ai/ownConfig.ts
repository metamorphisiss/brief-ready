export type OwnProvider = "groq" | "openrouter" | "gemini" | "anthropic" | "custom";

export interface OwnProviderConfig {
  key: string;
  model: string;
  baseUrl: string;
}

export interface OwnPrefs extends OwnProviderConfig {
  provider: OwnProvider;
  saved?: Partial<Record<OwnProvider, OwnProviderConfig>>;
}

export const OWN_DEFAULT_MODELS: Record<OwnProvider, string> = {
  groq: "openai/gpt-oss-20b",
  openrouter: "",
  gemini: "",
  anthropic: "claude-haiku-5-5",
  custom: "",
};

const VALID_PROVIDERS: ReadonlySet<string> = new Set<OwnProvider>(["groq", "openrouter", "gemini", "anthropic", "custom"]);

/** Normalizes saved `own` prefs (including legacy data without a per-provider map). */
export function normalizeOwnPrefs(raw: Partial<OwnPrefs> | undefined, fallback: OwnPrefs): OwnPrefs {
  const provider: OwnProvider = raw?.provider && VALID_PROVIDERS.has(raw.provider) ? raw.provider : fallback.provider;
  const active: OwnProviderConfig = {
    key: typeof raw?.key === "string" ? raw.key : provider === fallback.provider ? fallback.key : "",
    model: typeof raw?.model === "string" ? raw.model : OWN_DEFAULT_MODELS[provider],
    baseUrl: typeof raw?.baseUrl === "string" ? raw.baseUrl : "",
  };
  const saved: Partial<Record<OwnProvider, OwnProviderConfig>> = {};
  if (raw?.saved && typeof raw.saved === "object") {
    for (const [k, v] of Object.entries(raw.saved)) {
      if (!VALID_PROVIDERS.has(k) || !v || typeof v !== "object") continue;
      const p = k as OwnProvider;
      saved[p] = {
        key: typeof v.key === "string" ? v.key : "",
        model: typeof v.model === "string" ? v.model : OWN_DEFAULT_MODELS[p],
        baseUrl: typeof v.baseUrl === "string" ? v.baseUrl : "",
      };
    }
  }
  saved[provider] = active;
  return { provider, ...active, saved };
}

/** Updates a field for the active provider and keeps its saved slot in sync. */
export function updateOwnField(own: OwnPrefs, patch: Partial<OwnProviderConfig>): OwnPrefs {
  const next: OwnProviderConfig = {
    key: patch.key ?? own.key,
    model: patch.model ?? own.model,
    baseUrl: patch.baseUrl ?? own.baseUrl,
  };
  return {
    ...own,
    ...next,
    saved: { ...own.saved, [own.provider]: next },
  };
}

/** Switches provider, saving the current provider's credentials and restoring the target's (or blank defaults). */
export function switchOwnProvider(own: OwnPrefs, nextProvider: OwnProvider): OwnPrefs {
  if (nextProvider === own.provider) return own;
  const saved: Partial<Record<OwnProvider, OwnProviderConfig>> = {
    ...own.saved,
    [own.provider]: { key: own.key, model: own.model, baseUrl: own.baseUrl },
  };
  const target = saved[nextProvider] ?? { key: "", model: OWN_DEFAULT_MODELS[nextProvider], baseUrl: "" };
  saved[nextProvider] = target;
  return { provider: nextProvider, ...target, saved };
}

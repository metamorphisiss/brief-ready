import type { Link } from "./providers";
import type { ProjectType } from "../tree/data";

type Env = Record<string, string | undefined>;

/** Checked on 22 Dec 2026 against OpenRouter's model list and Google's pricing page. Free lists change, so both can be overridden. */
export const DEFAULT_OPENROUTER_MODEL = "z-ai/glm-5.3:free";
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);

/**
 * The hosted chain, built from environment variables. Every model id comes from config because free lists change.
 * Default daily caps are the limits printed on each provider's pages on 22 Dec 2026, kept a little low on purpose;
 * a 429 always wins over these numbers. Override with AI_CAP_<LINK>.
 */
export function chainFromEnv(env: Env): Link[] {
  const order = (env.AI_CHAIN ?? "groq_primary,groq_secondary,openrouter,cloudflare,gemini").split(",").map((s) => s.trim());
  const cap = (id: string, d: number) => num(env[`AI_CAP_${id.toUpperCase()}`], d);
  const all: Record<string, Link> = {
    groq_primary: {
      id: "groq_primary", label: "Groq", kind: "openai_compat", baseUrl: "https://api.groq.com/openai/v1",
      model: env.GROQ_MODEL_PRIMARY || "openai/gpt-oss-20b", apiKey: env.GROQ_API_KEY, jsonMode: "schema",
      dailyCap: cap("groq_primary", 90), enabled: true,
    },
    groq_secondary: {
      id: "groq_secondary", label: "Groq", kind: "openai_compat", baseUrl: "https://api.groq.com/openai/v1",
      model: env.GROQ_MODEL_SECONDARY || "openai/gpt-oss-120b", apiKey: env.GROQ_API_KEY, jsonMode: "schema",
      dailyCap: cap("groq_secondary", 90), enabled: true,
    },
    openrouter: {
      id: "openrouter", label: "OpenRouter", kind: "openai_compat", baseUrl: "https://openrouter.ai/api/v1",
      model: env.OPENROUTER_FREE_MODEL || DEFAULT_OPENROUTER_MODEL, apiKey: env.OPENROUTER_API_KEY, jsonMode: "none",
      dailyCap: cap("openrouter", 45), enabled: (env.OPENROUTER_FREE_MODEL || DEFAULT_OPENROUTER_MODEL).endsWith(":free"),
    },
    cloudflare: {
      id: "cloudflare", label: "Cloudflare Workers AI", kind: "cloudflare",
      model: env.CLOUDFLARE_MODEL || "@cf/openai/gpt-oss-120b", apiKey: env.CLOUDFLARE_API_TOKEN, accountId: env.CLOUDFLARE_ACCOUNT_ID,
      dailyCap: cap("cloudflare", 150), enabled: true,
    },
    gemini: {
      id: "gemini", label: "Google Gemini", kind: "gemini", model: env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, apiKey: env.GEMINI_API_KEY,
      usesDataForTraining: true, dailyCap: cap("gemini", 100), enabled: true,
    },
  };
  return order.map((id) => all[id]).filter((l): l is Link => Boolean(l));
}

export const allowTrainingFromEnv = (env: Env) => env.AI_ALLOW_TRAINING_PROVIDERS === "true";
export const userDailyCapFromEnv = (env: Env) => num(env.AI_DAILY_CAP_PER_USER, 10);

/** Bump when the prompt, schema or tree changes, so cached answers from the old setup are never reused. */
export const AI_CHAIN_VERSION = "1";

/** Bump when the decision trees change. Part of the cache key. */
export const TREE_VERSION = "1";

/** What the cache key is the hash of: both versions, the project type and the masked payload. Hash it with SHA-256 where crypto exists. */
export function cacheKeyInput(payloadJson: string, projectType: ProjectType): string {
  return `${TREE_VERSION}|${AI_CHAIN_VERSION}|${projectType}|${payloadJson}`;
}

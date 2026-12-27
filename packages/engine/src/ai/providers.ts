import { PROVIDER_SCHEMA, type AiRequestText } from "./prompt";

export type ProviderKind = "openai_compat" | "cloudflare" | "gemini" | "anthropic";

export interface Link {
  /** Stable id, e.g. "groq_primary". Circuits and counters are keyed by it. */
  id: string;
  /** Shown to the user: "Groq". */
  label: string;
  kind: ProviderKind;
  model: string;
  baseUrl?: string;
  apiKey?: string;
  /** Cloudflare only. */
  accountId?: string;
  /** Local models need no key. */
  keyOptional?: boolean;
  /** openai_compat: ask for a strict schema, a plain JSON object, or nothing (the prompt asks for JSON). */
  jsonMode?: "schema" | "object" | "none";
  /** True when the provider's free tier may use content to improve its products. Skipped unless the user opts in. */
  usesDataForTraining?: boolean;
  /** Requests per UTC day this app will spend on the link. 0 or missing means no app-side cap. */
  dailyCap?: number;
  enabled: boolean;
  /** Paid links exist only in Own key mode. */
  paid?: boolean;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface HttpRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export function hasCredentials(l: Link): boolean {
  if (l.keyOptional) return true;
  if (!l.apiKey) return false;
  return l.kind !== "cloudflare" || Boolean(l.accountId);
}

/** One request shape per provider family. `extra` holds the repair turns after a bad reply. */
export function buildHttpRequest(link: Link, req: AiRequestText, extra: ChatTurn[] = []): HttpRequest {
  const turns: ChatTurn[] = [{ role: "user", content: req.user }, ...extra];
  const json = { "Content-Type": "application/json" };

  switch (link.kind) {
    case "openai_compat": {
      const base = (link.baseUrl ?? "").replace(/\/+$/, "");
      const body: Record<string, unknown> = {
        model: link.model,
        temperature: 0,
        stream: false,
        messages: [{ role: "system", content: req.system }, ...turns],
      };
      // only hosts that do not keep or train on prompts; if none serves the model, the chain moves on
      if (link.id === "openrouter") body.provider = { data_collection: "deny" };
      if (link.jsonMode === "schema") {
        body.response_format = { type: "json_schema", json_schema: { name: req.schema?.name ?? "brief_points", strict: true, schema: req.schema?.schema ?? PROVIDER_SCHEMA } };
      } else if (link.jsonMode === "object") {
        body.response_format = { type: "json_object" };
      }
      return {
        url: `${base}/chat/completions`,
        headers: { ...json, ...(link.apiKey ? { Authorization: `Bearer ${link.apiKey}` } : {}) },
        body: JSON.stringify(body),
      };
    }
    case "cloudflare":
      return {
        url: `https://api.cloudflare.com/client/v4/accounts/${link.accountId}/ai/run/${link.model}`,
        headers: { ...json, Authorization: `Bearer ${link.apiKey}` },
        body: JSON.stringify({ messages: [{ role: "system", content: req.system }, ...turns] }),
      };
    case "gemini":
      return {
        // key goes in a header, never in the URL, so it cannot end up in access logs
        url: `https://generativelanguage.googleapis.com/v1beta/models/${link.model}:generateContent`,
        headers: { ...json, "x-goog-api-key": link.apiKey ?? "" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] })),
          generationConfig: { temperature: 0, responseMimeType: "application/json" },
        }),
      };
    case "anthropic":
      return {
        url: "https://api.anthropic.com/v1/messages",
        headers: {
          ...json,
          "x-api-key": link.apiKey ?? "",
          "anthropic-version": "2023-06-01",
          // Own-key mode runs in the user's browser, which Anthropic only allows with this header.
          "anthropic-dangerous-direct-browser-access": "true",
        },
        // Newer Claude models (including Haiku 5.5) reject sampling params like temperature with 400.
        body: JSON.stringify({ model: link.model, max_tokens: 4096, system: req.system, messages: turns }),
      };
  }
}

type Json = Record<string, unknown> | undefined;
const asRec = (v: unknown): Json => (v && typeof v === "object" ? (v as Record<string, unknown>) : undefined);
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** The model's text out of each provider's response body, or null when the shape is not recognised. */
export function extractText(link: Link, body: unknown): string | null {
  const root = asRec(body);
  if (!root) return null;
  switch (link.kind) {
    case "openai_compat": {
      const c = asRec(asArr(root.choices)[0]);
      const content = asRec(c?.message)?.content;
      return typeof content === "string" ? content : null;
    }
    case "cloudflare": {
      const result = asRec(root.result);
      const direct = result?.response;
      if (typeof direct === "string") return direct;
      if (direct && typeof direct === "object") return JSON.stringify(direct);
      // newer models answer in OpenAI chat shape
      const c = asRec(asArr(result?.choices)[0]);
      const content = asRec(c?.message)?.content;
      return typeof content === "string" ? content : null;
    }
    case "gemini": {
      const parts = asArr(asRec(asRec(asArr(root.candidates)[0])?.content)?.parts);
      const text = parts.map((p) => asRec(p)?.text).filter((t): t is string => typeof t === "string").join("");
      return text || null;
    }
    case "anthropic": {
      const text = asArr(root.content)
        .map((p) => asRec(p))
        .filter((p) => p?.type === "text" && typeof p.text === "string")
        .map((p) => p!.text as string)
        .join("");
      return text || null;
    }
  }
}

import type { AiPayload } from "../payload";

/** Same system prompt for every provider. The model only points at evidence; code decides every label. */
export const SYSTEM_PROMPT = `You read a client's messages about a website project and report what they actually said.
Rules:
1. Only use the text in <messages>. Never infer, assume or fill in details.
2. For every point, either quote the client's exact words (copy them character for character) or say not_mentioned.
3. If the client's words are vague (for example "modern", "soon", "a few"), mark vague and quote them.
4. If the client says they do not want something, mark ruled_out and quote it.
5. Tokens like [PERSON_1], [AMOUNT_1] or [DATE_1] are placeholders; keep them unchanged.
6. A point counts only when the client means it for this website. Talk about their own products and prices, or about arranging the work with you, is not_mentioned.
7. Output only JSON that matches the schema.`;

/** Strict JSON schema (Groq and Gemini accept it as is; other providers get it in the prompt text). */
export const PROVIDER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["nodes"],
  properties: {
    nodes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["nodeId", "status", "quote", "value", "reason"],
        properties: {
          nodeId: { type: "string" },
          status: { type: "string", enum: ["not_mentioned", "vague", "specific", "ruled_out"] },
          quote: { type: "string" },
          value: { type: "string" },
          reason: { type: "string" },
        },
      },
    },
  },
} as const;

export interface AiRequestText {
  system: string;
  user: string;
  /** The shape of the answer, for providers that can enforce one. Left out: the brief check's. */
  schema?: { name: string; schema: object };
}

/**
 * The user message holds only the unresolved points, the project type and the masked messages.
 * Names, contacts, amounts, dates and counts are already tokens by the time this runs.
 */
export function buildAiRequest(payload: AiPayload, projectType: string): AiRequestText {
  const points = payload.points.map((p) => `- ${p.id} | ${p.label} | settled when ${p.settledBy}`).join("\n");
  const messages = payload.messages.map((m) => `[${m.id}] ${m.role}: ${m.text}`).join("\n");
  const user = [
    `Project type: ${projectType}`,
    "",
    "Report on every point below, using the schema:",
    `{"nodes":[{"nodeId":"","status":"not_mentioned|vague|specific|ruled_out","quote":"","value":"","reason":""}]}`,
    "",
    "<points>",
    points,
    "</points>",
    "",
    "<messages>",
    messages,
    "</messages>",
  ].join("\n");
  return { system: SYSTEM_PROMPT, user };
}

export const REPAIR_PROMPT = "That was not valid JSON for the schema. Reply again with only the JSON object and nothing else.";

import { z } from "zod";
import type { MaskState } from "../mask";
import type { AiResult } from "../validate";

export const ProviderOutputSchema = z.object({
  nodes: z
    .array(
      z.object({
        nodeId: z.string().min(1),
        status: z.enum(["not_mentioned", "vague", "specific", "ruled_out"]),
        quote: z.string().default(""),
        value: z.string().nullable().optional().default(""),
        reason: z.string().nullable().optional().default(""),
      }),
    )
    .max(200),
});
export type ProviderOutput = z.infer<typeof ProviderOutputSchema>;

export type ParseResult = { ok: true; output: ProviderOutput } | { ok: false; error: string };

/** Pull the JSON object out of a model reply (it may be wrapped in a code fence or have text around it). */
export function jsonIn(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const stripped = text.replace(/```(?:json)?/gi, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, error: "no JSON object" };
  try {
    return { ok: true, value: JSON.parse(stripped.slice(start, end + 1)) };
  } catch {
    return { ok: false, error: "invalid JSON" };
  }
}

export function parseModelText(text: string): ParseResult {
  const json = jsonIn(text);
  if (!json.ok) return json;
  const parsed = ProviderOutputSchema.safeParse(json.value);
  return parsed.success ? { ok: true, output: parsed.data } : { ok: false, error: "schema mismatch" };
}

/**
 * Map what the provider said onto the validator's input. Tokens in a value are restored here, in the browser;
 * the validator restores tokens in quotes itself. Nothing here decides a label.
 */
export function toAiResult(output: ProviderOutput, mask: MaskState): AiResult {
  return {
    results: output.nodes.map((n) => ({
      nodeId: n.nodeId,
      mentioned: n.status !== "not_mentioned",
      ruledOut: n.status === "ruled_out",
      quote: n.quote,
      value: n.value ? mask.restore(n.value) : null,
    })),
  };
}

import type { Brief } from "./brief";

export interface BuilderPromptOptions {
  /** "3 of 8 settled": added so the builder knows how firm the brief is. */
  readiness?: { settled: number; total: number };
}

/**
 * Turn a brief into a prompt for a website builder or coding assistant. Only settled points become instructions;
 * everything else is listed as "ask me, do not guess", which is the point of the product.
 */
export function builderPrompt(brief: Brief, opts: BuilderPromptOptions = {}): string {
  const decided: string[] = [];
  const open: string[] = [];
  for (const s of brief.sections) {
    const settled = s.lines.filter((l) => !l.tbc && l.state !== "info");
    if (s.override?.trim()) decided.push(`## ${s.title}`, s.override.trim(), "");
    else if (settled.length) {
      decided.push(`## ${s.title}`);
      for (const l of settled) decided.push(`- ${l.label}: ${l.text}`);
      decided.push("");
    }
    for (const l of s.lines) if (l.tbc) open.push(`- ${s.title}: ${l.label}`);
  }

  const out = [
    `Build this project: ${brief.title}.`,
    "",
    "Use only the decisions below. They come from the client's own words and are settled.",
    "If something you need is listed under \"Not decided yet\", ask me. Do not guess it and do not fill it with a default.",
  ];
  if (opts.readiness) out.push("", `Brief status: ${opts.readiness.settled} of ${opts.readiness.total} parts settled.`);
  out.push("", "# Decided", "", ...(decided.length ? decided : ["(nothing is settled yet)", ""]));
  out.push("# Not decided yet (ask me)", "", ...(open.length ? open : ["- nothing"]));
  return out.join("\n").trimEnd() + "\n";
}

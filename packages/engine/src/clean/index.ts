import type { CleanResult, Message, Role, SourceType } from "../types";
import { parseEmail } from "./email";
import { splitLines } from "./lines";
import { isWhatsAppHeader, parseWhatsApp } from "./whatsapp";

export interface CleanOptions {
  /** Force a source type instead of detecting it. */
  sourceType?: SourceType;
  /** Maps a speaker name to a role. Remembered per project by the app. */
  roles?: Record<string, Role>;
  /** Name of the freelancer, if known: that speaker becomes "me". */
  meName?: string;
  /** source.start of dropped lines the user chose to keep after all ("Show everything I dropped"). */
  restore?: number[];
}

export const CLIENT_LINK_SPEAKER = "Client (link)";
/** The question line before each link answer, so a bare "15 Jan" is read as the answer to that question. Always the freelancer. */
export const ME_LINK_SPEAKER = "You (link)";
/** Speakers the app writes itself, so their side is known without asking "Which one is you?". */
const LINK_ROLES = new Map<string, Role>([[CLIENT_LINK_SPEAKER, "client"], [ME_LINK_SPEAKER, "me"]]);

const HEADER_FIELD = /^(from|sent|date|to|cc|bcc|subject)\s*:/i;

/** A real email has a header block (From: plus another header line), a quoted reply, or a signature. */
function looksLikeEmail(original: string, lines: ReturnType<typeof splitLines>): boolean {
  for (let i = 0; i < lines.length; i++) {
    if (/^from\s*:/i.test(lines[i].text.trim())) {
      const next = lines.slice(i + 1, i + 4).filter((l) => HEADER_FIELD.test(l.text.trim()));
      if (next.length >= 1) return true;
    }
  }
  return (
    /^on\b.{6,}\bwrote:\s*$/im.test(original) ||
    /^on\b.{6,}[^:]\s*\n\s*wrote:\s*$/im.test(original) ||
    /^>/m.test(original) ||
    /^-{2,}\s*original message\s*-{2,}/im.test(original) ||
    /^sent from my\b/im.test(original) ||
    /^(?:best regards|kind regards|warm regards|regards|sincerely|yours sincerely|yours truly)[,.]?\s*$/im.test(original)
  );
}

export function detectSourceType(original: string): SourceType {
  const lines = splitLines(original);
  let wa = 0;
  for (const l of lines) if (isWhatsAppHeader(l.text)) wa += 1;
  if (wa >= 2 || (wa === 1 && lines.filter((l) => l.text.trim()).length <= 3)) return "whatsapp";
  return looksLikeEmail(original, lines) ? "email" : "plain";
}

function applyRoles(messages: Message[], opts: CleanOptions): Message[] {
  const me = opts.meName?.trim().toLowerCase();
  return messages.map((m) => {
    const mapped = LINK_ROLES.get(m.speaker) ?? opts.roles?.[m.speaker];
    if (mapped) return { ...m, role: mapped };
    if (me && m.speaker.toLowerCase().includes(me)) return { ...m, role: "me" as Role };
    return m;
  });
}

function withRestored(result: CleanResult, opts: CleanOptions): CleanResult {
  if (!opts.restore?.length) return result;
  const keep = new Set(opts.restore);
  const back = result.dropped.filter((d) => keep.has(d.source.start));
  if (back.length === 0) return result;
  const restored: Message[] = back.map((d) => ({
    id: "r",
    speaker: d.speaker ?? "Restored text",
    role: "unknown" as Role,
    timestamp: d.timestamp,
    text: d.text,
    source: d.source,
  }));
  const messages = applyRoles([...result.messages, ...restored].sort((a, b) => a.source.start - b.source.start), opts).map((m, i) => ({ ...m, id: `m${i + 1}` }));
  return {
    ...result,
    messages,
    dropped: result.dropped.filter((d) => !keep.has(d.source.start)),
    speakers: [...new Set(messages.map((m) => m.speaker))],
  };
}

export function clean(original: string, opts: CleanOptions = {}): CleanResult {
  return withRestored(cleanRaw(original, opts), opts);
}

function cleanRaw(original: string, opts: CleanOptions): CleanResult {
  const sourceType = opts.sourceType ?? detectSourceType(original);

  if (sourceType === "whatsapp") {
    const r = parseWhatsApp(original);
    const messages = applyRoles(r.messages, opts);
    return {
      sourceType,
      messages,
      dropped: r.dropped,
      speakers: [...new Set(messages.map((m) => m.speaker))],
      dateOrder: r.dateOrder,
      dateOrderGuessed: r.guessed,
    };
  }

  if (sourceType === "email") {
    const r = parseEmail(original);
    const messages = applyRoles(r.messages, opts);
    return { sourceType, messages, dropped: r.dropped, speakers: [...new Set(messages.map((m) => m.speaker))] };
  }

  // Plain text or the freelancer's own notes: one message that covers the paste.
  const start = original.length - original.trimStart().length;
  const text = original.trim();
  if (text === "") return { sourceType, messages: [], dropped: [], speakers: [] };
  const role: Role = sourceType === "notes" ? "me" : "client";
  const speaker = sourceType === "notes" ? "Notes" : "Pasted text";
  return {
    sourceType,
    messages: [{ id: "m1", speaker, role, text, source: { start, end: start + text.length } }],
    dropped: [],
    speakers: [speaker],
  };
}

/** True when a chat has speakers but none are mapped to client or me yet. */
export function needsRoleMapping(result: CleanResult): boolean {
  return (
    (result.sourceType === "whatsapp" || result.sourceType === "email") &&
    result.messages.length > 0 &&
    result.messages.every((m) => m.role === "unknown")
  );
}

export { parseWhatsApp, parseEmail, splitLines };
export { noiseReason } from "./noise";

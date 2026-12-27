import { findAmounts } from "../rules/amounts";
import { findCounts } from "../rules/counts";
import { findDates } from "../rules/dates";
import type { DateOrder, Message, Role } from "../types";
import { findNames, knownNamesIn } from "./names";

export type TokenType =
  | "PHONE" | "EMAIL" | "URL" | "CARD" | "ACCOUNT" | "ID" | "PERSON" | "ADDRESS"
  | "AMOUNT" | "DATE" | "COUNT";

export interface TokenEntry {
  type: TokenType;
  value: string;
}

/** Per-analysis token map. Same value gives the same token; it lives in memory only. */
export class MaskState {
  private byValue = new Map<string, string>();
  private counters = new Map<TokenType, number>();
  readonly tokens: Record<string, TokenEntry> = {};

  token(type: TokenType, value: string): string {
    // quotes are matched exactly, so "Vikram" and "vikram" must each come back as they were typed
    const key = `${type}\u0000${type === "PERSON" ? value : value.toLowerCase()}`;
    const have = this.byValue.get(key);
    if (have) return have;
    const n = (this.counters.get(type) ?? 0) + 1;
    this.counters.set(type, n);
    const tok = `[${type}_${n}]`;
    this.byValue.set(key, tok);
    this.tokens[tok] = { type, value };
    return tok;
  }

  /** Put the real values back (used on AI output before the quote check). */
  restore(text: string): string {
    return text.replace(/\[([A-Z]+)_(\d+)\]/g, (whole) => this.tokens[whole]?.value ?? whole);
  }
}

// ---------- identifier detectors (order matters) ----------

function luhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

interface Detector {
  type: TokenType;
  re: RegExp;
  accept?: (m: string) => boolean;
}

const DETECTORS: Detector[] = [
  { type: "URL", re: /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi },
  { type: "EMAIL", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g },
  {
    type: "CARD",
    re: /(?<![\w-])(?:\d[ -]?){13,19}(?![\w-])/g,
    accept: (m) => {
      const d = m.replace(/\D/g, "");
      return d.length >= 13 && d.length <= 19 && luhn(d);
    },
  },
  { type: "ACCOUNT", re: /\b[A-Z]{2}\d{2}[ ]?(?:[A-Z0-9]{4}[ ]?){2,7}[A-Z0-9]{1,4}\b/g, accept: (m) => m.replace(/\s/g, "").length >= 15 }, // IBAN
  { type: "ID", re: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g }, // GSTIN
  { type: "ID", re: /\b[A-Z]{5}\d{4}[A-Z]\b/g }, // PAN
  { type: "ID", re: /(?<![\d-])\d{4}[ -]\d{4}[ -]\d{4}(?![\d-])/g }, // Aadhaar shape
  { type: "ACCOUNT", re: /\b[\w.-]{2,}@(?:ok)?[a-z]{2,}\b(?!\.[a-z])/gi, accept: (m) => !m.includes(".") || /@(?:ok)?[a-z]+$/i.test(m) }, // UPI
  { type: "ACCOUNT", re: /(?<=\b(?:account|a\/c|acct|ac)(?:\s*(?:no|number|num|#))?[.:\s]{1,4})\d{9,18}\b/gi },
  {
    type: "PHONE",
    re: /(?<![\w₹$€£.,])(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?){2,4}\d{2,5}(?![\w])/g,
    accept: (m) => {
      const digits = m.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 13) return false;
      return !/^\d{4}-\d{2}-\d{2}$/.test(m.trim());
    },
  },
  // Street-style address lines and PIN codes with context.
  {
    type: "ADDRESS",
    re: /\b\d{1,5}[A-Za-z]?(?:[,/-]\s*\d{1,4})?,?\s+(?:[A-Z][A-Za-z0-9.'-]*\s+){0,4}(?:street|st\.?|road|rd\.?|lane|ln\.?|avenue|ave\.?|nagar|colony|sector|block|apartments?|apt\.?|floor|marg|chowk|society|layout|cross|main)\b[^\n.]{0,40}/gi,
  },
  { type: "ADDRESS", re: /\b(?:pin(?:\s*code)?|zip|postal code)[:\s-]*\d{5,6}\b/gi },
  { type: "ADDRESS", re: /(?<=,\s?[A-Z][A-Za-z]+[,\s-]{1,3})[1-9]\d{2}\s?\d{3}\b/g },
];

const NAME_STOP = new Set([
  "there", "all", "team", "everyone", "guys", "sir", "madam", "mam", "again", "so", "and", "you", "folks",
  "friend", "friends", "regards", "thanks", "the", "a", "an", "it", "this", "that",
]);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Names the greeting and sign-off patterns reveal, e.g. "Hi Rohan," or "- Priya". */
export function namesFromText(text: string): string[] {
  const found = new Set<string>();
  const greet = /\b(?:hi|hello|hey|dear|regards|thanks|thank you|cheers|best|sincerely)[,!:]?\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)/g;
  let m: RegExpExecArray | null;
  while ((m = greet.exec(text))) {
    const parts = m[1].split(/\s+/).filter((p) => !NAME_STOP.has(p.toLowerCase()));
    if (parts.length) found.add(parts.join(" "));
  }
  const sign = /(?:^|\n)\s*[-–—~]\s*([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)\s*$/gm;
  while ((m = sign.exec(text))) found.add(m[1]);
  return [...found];
}

export interface MaskContext {
  /** Names to hide: speakers and the client name field. */
  names: string[];
  dateOrder?: DateOrder;
  /** Probable names, hidden only in this exact spelling. */
  exact?: string[];
  /** Reference date for relative dates. */
  ref?: Date;
}

const GENERIC_SPEAKERS = new Set(["pasted text", "notes", "sender", "me", "you", "client"]);

function replaceIdentifiers(text: string, state: MaskState): string {
  let out = text;
  for (const d of DETECTORS) {
    d.re.lastIndex = 0;
    out = out.replace(d.re, (m) => (d.accept && !d.accept(m) ? m : state.token(d.type, m.replace(/[\s,.;]+$/, "")) + (/[\s,.;]+$/.exec(m)?.[0] ?? "")));
  }
  return out;
}

/** `names` are hidden in any case, `exact` only as spelled. */
function replaceNames(text: string, state: MaskState, names: string[], exact: string[]): string {
  const all = new Set<string>();
  for (const n of names) {
    const t = n.trim();
    if (!t || GENERIC_SPEAKERS.has(t.toLowerCase())) continue;
    all.add(t);
    for (const part of t.split(/\s+/)) if (part.length >= 3 && !NAME_STOP.has(part.toLowerCase())) all.add(part);
  }
  return hide(hide(text, state, [...all], "giu"), state, exact, "gu");
}

function hide(text: string, state: MaskState, names: string[], flags: string): string {
  if (!names.length) return text;
  // longest first so "Rohan Mehta" wins over "Rohan"
  const any = [...names].sort((a, b) => b.length - a.length).map(escapeRe).join("|");
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${any})(?![\\p{L}\\p{N}_])`, flags), (m) => state.token("PERSON", m));
}

function replaceNumbers(text: string, state: MaskState, ctx: MaskContext): string {
  let out = text;
  // amounts
  const amounts = findAmounts(out);
  for (const h of [...amounts].reverse()) out = out.slice(0, h.start) + state.token("AMOUNT", h.text) + out.slice(h.end);
  // exact dates (vague words such as "ASAP" stay visible so the model can reason about them)
  const dates = findDates(out, ctx.ref ?? new Date(), ctx.dateOrder ?? "DMY").filter((d) => d.kind === "exact");
  for (const h of [...dates].reverse()) out = out.slice(0, h.start) + state.token("DATE", h.text) + out.slice(h.end);
  // counts: hide only the number, keep the unit ("[COUNT_1] pages")
  const counts = findCounts(out);
  for (const h of [...counts].reverse()) {
    const piece = out.slice(h.start, h.end);
    const numRe = /\d{1,4}(?:\s*(?:-|–|to)\s*\d{1,4})?|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred)\b/i;
    const m = numRe.exec(piece);
    if (!m) continue;
    const replaced = piece.slice(0, m.index) + state.token("COUNT", m[0]) + piece.slice(m.index + m[0].length);
    out = out.slice(0, h.start) + replaced + out.slice(h.end);
  }
  return out;
}

export function maskText(text: string, state: MaskState, ctx: MaskContext): string {
  const found = findNames(text);
  const names = [...ctx.names, ...namesFromText(text), ...found.sure];
  let out = replaceIdentifiers(text, state);
  out = replaceNames(out, state, names, [...(ctx.exact ?? []), ...found.likely]);
  out = replaceNumbers(out, state, ctx);
  return out;
}

export interface MaskedMessage {
  id: string;
  role: Role;
  text: string;
}

export interface MaskResult {
  messages: MaskedMessage[];
  state: MaskState;
}

/** Mask every message for the AI payload. Speaker names are replaced by their role. */
export function maskMessages(messages: Message[], ctx: Omit<MaskContext, "names"> & { names?: string[] }, state = new MaskState()): MaskResult {
  const speakerNames = messages.map((m) => m.speaker);
  const names = [...(ctx.names ?? []), ...speakerNames];
  // learn names across the whole paste first, so a later mention is masked too
  const joined = messages.map((m) => m.text).join("\n");
  const found = findNames(joined);
  const learned = [...namesFromText(joined), ...found.sure];
  const out = messages.map((m) => ({
    id: m.id,
    role: m.role,
    text: maskText(m.text, state, { ...ctx, names: [...names, ...learned], exact: found.likely, ref: ctx.ref }),
  }));
  return { messages: out, state };
}

/** Anything that still looks like an identifier. The AI payload must return an empty list. */
export function findLeftoverIdentifiers(payload: string, names: string[] = []): string[] {
  const left: string[] = [];
  // the payload is JSON: a written-out "\\n" would otherwise glue itself to the next word
  const scrub = payload.replace(/\[[A-Z]+_\d+\]/g, " ").replace(/\\[nrt]/g, " ");
  left.push(...knownNamesIn(scrub));
  for (const d of DETECTORS) {
    d.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = d.re.exec(scrub))) {
      if (!d.accept || d.accept(m[0])) left.push(m[0]);
      if (m[0].length === 0) d.re.lastIndex += 1;
    }
  }
  for (const n of names) {
    if (GENERIC_SPEAKERS.has(n.trim().toLowerCase())) continue; // "Pasted text" is a label, not a person
    for (const part of n.split(/\s+/)) {
      if (part.length < 3 || GENERIC_SPEAKERS.has(part.toLowerCase())) continue;
      if (new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(part)}(?![\\p{L}\\p{N}])`, "iu").test(scrub) && !left.includes(part)) left.push(part);
    }
  }
  return left;
}

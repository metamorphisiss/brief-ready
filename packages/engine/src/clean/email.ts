import type { Dropped, Message } from "../types";
import { noiseReason } from "./noise";
import { splitLines, type Line } from "./lines";

const HEADER_FIELD = /^(from|sent|date|to|cc|bcc|subject|reply-to)\s*:/i;
const ON_WROTE_FULL = /^on\b.{6,}\bwrote:\s*$/i;
const ON_START = /^on\b.{6,}[^:]$/i;
const WROTE_ONLY = /^wrote:\s*$/i;
const ORIGINAL_MSG = /^-{2,}\s*(original message|forwarded message)\s*-{2,}\s*$/i;
const OUTLOOK_RULE = /^_{10,}\s*$/;
const SIG_DELIM = /^--\s*$/;
const CLOSING = /^(best regards|kind regards|warm regards|many thanks|thanks and regards|thanks & regards|regards|thanks|thank you|cheers|sincerely|best|yours sincerely|yours truly)[,.!]?\s*$/i;
const SENT_FROM = /^sent from my\b/i;
const DISCLAIMER = /^(this (e-?mail|message)|confidential|disclaimer|the information)/i;

/** Reads like a sentence or a request, not like a name, job title, phone number or address in a signature. */
const SAYS_SOMETHING = /\b(?:we|i|i'm|i'd|you|please|need|needs|want|also|can|could|would|will|should|must|have|budget|deadline|p\.?s)\b/i;
const CONTACT_LINE = /@|https?:|www\.|^[+\d\s().-]+$/i;
function hasContent(line: string): boolean {
  const t = line.trim().replace(/\u2019/g, "'");
  return t.split(/\s+/).length >= 2 && !CONTACT_LINE.test(t) && SAYS_SOMETHING.test(t);
}

function fromName(value: string): string {
  const v = value.trim();
  const m = /^"?([^"<]+?)"?\s*<[^>]+>$/.exec(v);
  if (m) return m[1].trim();
  const m2 = /^([^<@]+?)\s*<?[^@\s]+@[^>\s]+>?$/.exec(v);
  if (m2 && m2[1].trim()) return m2[1].trim();
  return v.replace(/<.*$/, "").trim() || v;
}

interface Block {
  speaker: string;
  timestamp?: string;
  bodyLines: Line[];
}

export function parseEmail(original: string): { messages: Message[]; dropped: Dropped[] } {
  const lines = splitLines(original);
  const blocks: Block[] = [];
  const dropped: Dropped[] = [];
  let cur: Block = { speaker: "Sender", bodyLines: [] };
  let quoted = false; // after "On … wrote:" everything is quoted history…
  let marked = false; // …unless its lines carry ">": then a line without one is the reply
  let i = 0;

  const pushBlock = () => {
    if (cur.bodyLines.length > 0) blocks.push(cur);
  };
  const dropLine = (l: Line, reason: string) => {
    if (l.text.trim() !== "") dropped.push({ text: l.text, reason, source: { start: l.start, end: l.end } });
  };

  while (i < lines.length) {
    const l = lines[i];
    const t = l.text.trim();

    // Header block: starts with From:, continues over header fields until a blank line.
    if (/^from\s*:/i.test(t) && (i === 0 || lines[i - 1].text.trim() === "" || quoted === false)) {
      // Only treat as a new message if a few header fields follow (guards "From: now on I want…").
      let j = i + 1;
      let fields = 1;
      let speaker = fromName(t.replace(/^from\s*:\s*/i, ""));
      while (j < lines.length && HEADER_FIELD.test(lines[j].text.trim())) {
        fields += 1;
        j += 1;
      }
      if (fields >= 2) {
        pushBlock();
        for (let k = i; k < j; k++) dropLine(lines[k], "email header");
        quoted = false;
        marked = false;
        cur = { speaker, bodyLines: [] };
        i = j;
        continue;
      }
    }

    if (ORIGINAL_MSG.test(t) || OUTLOOK_RULE.test(t)) {
      dropLine(l, "email separator");
      quoted = true;
      i += 1;
      continue;
    }

    if (ON_WROTE_FULL.test(t) || (ON_START.test(t) && i + 1 < lines.length && WROTE_ONLY.test(lines[i + 1].text.trim()))) {
      dropLine(l, "quoted earlier message");
      if (!ON_WROTE_FULL.test(t)) {
        dropLine(lines[i + 1], "quoted earlier message");
        i += 1;
      }
      quoted = true;
      marked = false;
      i += 1;
      continue;
    }

    if (t.startsWith(">")) {
      marked = true;
      dropLine(l, "quoted earlier message");
      i += 1;
      continue;
    }

    if (quoted && !marked) {
      dropLine(l, "quoted earlier message");
      i += 1;
      continue;
    }

    cur.bodyLines.push(l);
    i += 1;
  }
  pushBlock();

  const messages: Message[] = [];
  let n = 0;
  for (const b of blocks) {
    // Cut the signature: "--", a closing phrase, or "Sent from my …" through the end (if it's short).
    let cut = b.bodyLines.length;
    const signature = new Set<Line>(); // signature lines with more of the message below them
    for (let k = 0; k < b.bodyLines.length; k++) {
      const t = b.bodyLines[k].text.trim();
      const remaining = b.bodyLines.slice(k).filter((x) => x.text.trim() !== "").length;
      if (SIG_DELIM.test(t) || SENT_FROM.test(t) || (CLOSING.test(t) && remaining <= 5) || (DISCLAIMER.test(t) && k > 0 && remaining <= 6)) {
        // "Thanks" is not always goodbye: go on from the next line that says something
        let more = -1;
        if (CLOSING.test(t)) {
          for (let j = k + 1; j < b.bodyLines.length && !DISCLAIMER.test(b.bodyLines[j].text.trim()); j++) {
            if (hasContent(b.bodyLines[j].text)) {
              more = j;
              break;
            }
          }
        }
        if (more > 0) {
          for (; k < more; k++) signature.add(b.bodyLines[k]);
          continue;
        }
        cut = k;
        break;
      }
    }
    for (let k = cut; k < b.bodyLines.length; k++) dropLine(b.bodyLines[k], "signature or disclaimer");
    for (const l of signature) dropLine(l, "signature or disclaimer");
    // A message is one unbroken slice of the original, so what was cut out of the middle splits it.
    const runs: Line[][] = [];
    for (const l of b.bodyLines.slice(0, cut)) {
      if (signature.has(l)) continue;
      const run = runs[runs.length - 1];
      if (run && /^\r?\n$/.test(original.slice(run[run.length - 1].end, l.start))) run.push(l);
      else runs.push([l]);
    }
    for (const kept of runs) {
      while (kept.length && kept[0].text.trim() === "") kept.shift();
      while (kept.length && kept[kept.length - 1].text.trim() === "") kept.pop();
      if (kept.length === 0) continue;
      const start = kept[0].start;
      const end = kept[kept.length - 1].end;
      const text = original.slice(start, end);
      const why = noiseReason(text);
      if (why) {
        dropped.push({ speaker: b.speaker, text, reason: why, source: { start, end } });
        continue;
      }
      n += 1;
      messages.push({ id: `m${n}`, speaker: b.speaker, role: "unknown", timestamp: b.timestamp, text, source: { start, end } });
    }
  }
  return { messages, dropped };
}

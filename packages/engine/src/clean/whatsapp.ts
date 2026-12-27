import type { DateOrder, Dropped, Message } from "../types";
import { noiseReason } from "./noise";
import { splitLines, type Line } from "./lines";

const INVIS = "[\\u200e\\u200f\\u202a-\\u202e\\ufeff]*";
const HEADER = new RegExp(
  "^" + INVIS +
    "\\[?(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{2,4}),?\\s+(\\d{1,2}):(\\d{2})(?::\\d{2})?\\s*([ap]\\.?m\\.?)?\\]?\\s*[-–—]?\\s*(.*)$",
  "i",
);
const SPEAKER = /^([^:]{1,60}?):\s*(.*)$/;

export function isWhatsAppHeader(line: string): boolean {
  return HEADER.test(line);
}

interface Raw {
  a: number;
  b: number;
  year: number;
  hh: number;
  mm: number;
  ampm?: string;
  speaker: string | null; // null = system line
  bodyStart: number;
  bodyEnd: number;
  headerStart: number;
  lastLineEnd: number;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function parseWhatsApp(
  original: string,
): { messages: Message[]; dropped: Dropped[]; dateOrder: DateOrder; guessed: boolean } {
  const lines = splitLines(original);
  const raws: Raw[] = [];
  const before: Line[] = []; // text above the first header: nobody to put it to

  for (const line of lines) {
    const m = HEADER.exec(line.text);
    if (m) {
      const rest = m[7] ?? "";
      const sp = SPEAKER.exec(rest);
      const restOffset = line.text.length - rest.length;
      let ampm = m[6]?.toLowerCase().replace(/\./g, "");
      raws.push({
        a: Number(m[1]),
        b: Number(m[2]),
        year: Number(m[3]),
        hh: Number(m[4]),
        mm: Number(m[5]),
        ampm,
        speaker: sp ? sp[1].trim() : null,
        bodyStart: line.start + restOffset + (sp ? rest.length - sp[2].length : 0),
        bodyEnd: line.end,
        headerStart: line.start,
        lastLineEnd: line.end,
      });
    } else if (raws.length > 0 && line.text.trim() !== "") {
      const cur = raws[raws.length - 1];
      cur.lastLineEnd = line.end;
      cur.bodyEnd = line.end;
    } else if (line.text.trim() !== "") {
      before.push(line);
    }
    // a blank line does not extend the previous message
  }

  // Date order: a value > 12 in the first slot means DD/MM; in the second slot means MM/DD.
  let dmy = false;
  let mdy = false;
  for (const r of raws) {
    if (r.a > 12) dmy = true;
    if (r.b > 12) mdy = true;
  }
  const guessed = !dmy && !mdy;
  const order: DateOrder = mdy && !dmy ? "MDY" : "DMY";

  const messages: Message[] = [];
  const dropped: Dropped[] = [];
  if (before.length) {
    const source = { start: before[0].start, end: before[before.length - 1].end };
    dropped.push({ text: original.slice(source.start, source.end), reason: "no sender: before the first message", source });
  }
  let n = 0;
  for (const r of raws) {
    const day = order === "DMY" ? r.a : r.b;
    const month = order === "DMY" ? r.b : r.a;
    const year = r.year < 100 ? 2000 + r.year : r.year;
    let hh = r.hh;
    if (r.ampm === "pm" && hh < 12) hh += 12;
    if (r.ampm === "am" && hh === 12) hh = 0;
    const timestamp = `${year}-${pad(month)}-${pad(day)}T${pad(hh)}:${pad(r.mm)}`;
    const raw = original.slice(r.bodyStart, r.bodyEnd).replace(/\s+$/, "");
    const lead = raw.length - raw.trimStart().length;
    const text = raw.slice(lead);
    const bodyStart = r.bodyStart + lead;
    const end = bodyStart + text.length;
    if (r.speaker === null) {
      dropped.push({ text: original.slice(r.headerStart, r.lastLineEnd), reason: "system message", source: { start: r.headerStart, end: r.lastLineEnd } });
      continue;
    }
    const why = noiseReason(text);
    if (why || text === "") {
      dropped.push({ speaker: r.speaker, timestamp, text, reason: why ?? "empty", source: { start: bodyStart, end } });
      continue;
    }
    n += 1;
    messages.push({
      id: `m${n}`,
      speaker: r.speaker,
      role: "unknown",
      timestamp,
      text,
      source: { start: bodyStart, end },
    });
  }
  return { messages, dropped, dateOrder: order, guessed };
}

export type { Line };

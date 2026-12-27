import type { DateHit, DateOrder } from "../types";
import { WORD_NUMBERS } from "./numbers";

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12,
};
const DAYS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};

const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY_RE = "(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thur?s?|fri|sat)";
const NUM_WORDS = Object.keys(WORD_NUMBERS).filter((w) => w !== "a" && w !== "an").join("|");

function iso(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

function addDays(ref: Date, n: number): string {
  const d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate() + n));
  return d.toISOString().slice(0, 10);
}

function addMonths(ref: Date, n: number): string {
  const totalMonths = ref.getUTCFullYear() * 12 + ref.getUTCMonth() + n;
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(ref.getUTCDate(), lastDay);
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/** The next occurrence of a weekday, counting today. */
function nextWeekday(ref: Date, target: number): string {
  const diff = (target - ref.getUTCDay() + 7) % 7;
  return addDays(ref, diff);
}

/** "next friday": that weekday in the following calendar week (Monday to Sunday). */
function weekdayOfNextWeek(ref: Date, target: number): string {
  const sinceMonday = (ref.getUTCDay() + 6) % 7;
  return addDays(ref, 7 - sinceMonday + ((target + 6) % 7));
}

function yearFor(ref: Date, m: number, d: number, explicit?: number): number {
  if (explicit) return explicit < 100 ? 2000 + explicit : explicit;
  const y = ref.getUTCFullYear();
  const candidate = Date.UTC(y, m - 1, d);
  const today = Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
  return candidate < today ? y + 1 : y;
}

interface Pat {
  re: RegExp;
  make: (m: RegExpExecArray, ref: Date, order: DateOrder) => string | "vague" | null;
}

const PATTERNS: Pat[] = [
  // 2026-01-15
  { re: /\b(\d{4})-(\d{2})-(\d{2})\b/g, make: (m) => iso(+m[1], +m[2], +m[3]) },
  // 15 Jan, 15th January 2026
  {
    re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MONTH_RE}\\b(?:,?\\s+(\\d{4}))?`, "gi"),
    make: (m, ref) => {
      const mo = MONTHS[m[2].toLowerCase()];
      const d = +m[1];
      return iso(yearFor(ref, mo, d, m[3] ? +m[3] : undefined), mo, d);
    },
  },
  // Jan 15, January 15th 2026
  {
    re: new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, "gi"),
    make: (m, ref) => {
      const mo = MONTHS[m[1].toLowerCase()];
      const d = +m[2];
      return iso(yearFor(ref, mo, d, m[3] ? +m[3] : undefined), mo, d);
    },
  },
  // 15/01/2026, 15-1-26
  {
    re: /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/g,
    make: (m, ref, order) => {
      const a = +m[1];
      const b = +m[2];
      const day = order === "DMY" ? a : b;
      const month = order === "DMY" ? b : a;
      return iso(yearFor(ref, month, day, +m[3]), month, day);
    },
  },
  { re: /\btomorrow\b/gi, make: (_m, ref) => addDays(ref, 1) },
  { re: /\bday after tomorrow\b/gi, make: (_m, ref) => addDays(ref, 2) },
  { re: /\bnext\s+week\b/gi, make: (_m, ref) => addDays(ref, 7) },
  { re: /\bnext\s+month\b/gi, make: (_m, ref) => addMonths(ref, 1) },
  {
    re: /\bend of (?:the\s+)?month\b/gi,
    make: (_m, ref) => new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0)).toISOString().slice(0, 10),
  },
  {
    re: /\bend of (?:the\s+)?week\b/gi,
    make: (_m, ref) => nextWeekday(ref, 5),
  },
  {
    re: new RegExp(`\\bnext\\s+${DAY_RE}\\b`, "gi"),
    make: (m, ref) => weekdayOfNextWeek(ref, DAYS[m[1].toLowerCase()]),
  },
  {
    re: new RegExp(`\\b(?:by|before|on|this)\\s+${DAY_RE}\\b`, "gi"),
    make: (m, ref) => nextWeekday(ref, DAYS[m[1].toLowerCase()]),
  },
  {
    re: new RegExp(`\\bin\\s+(\\d+|${NUM_WORDS}|a couple of|a|an)\\s+(day|week|month)s?\\b`, "gi"),
    make: (m, ref) => {
      const raw = m[1].toLowerCase();
      const n = /^\d+$/.test(raw) ? +raw : raw === "a couple of" ? 2 : (WORD_NUMBERS[raw] ?? 1);
      const unit = m[2].toLowerCase();
      if (unit === "day") return addDays(ref, n);
      if (unit === "week") return addDays(ref, n * 7);
      return addMonths(ref, n);
    },
  },
  {
    re: /\b(?:in|within)\s+a\s+couple\s+of\s+(day|week|month)s?\b/gi,
    make: (m, ref) => {
      const u = m[1].toLowerCase();
      return u === "day" ? addDays(ref, 2) : u === "week" ? addDays(ref, 14) : addMonths(ref, 2);
    },
  },
  { re: /\bwithin\s+(\d+)\s+(day|week)s?\b/gi, make: (m, ref) => addDays(ref, +m[1] * (m[2].toLowerCase() === "week" ? 7 : 1)) },
  // vague deadlines
  { re: /\b(?:a\.s\.a\.p\.?|as soon as possible|asap|right away|immediately|very soon|soon|shortly|urgent(?:ly)?)\b/gi, make: () => "vague" },
  { re: /\b(?:end of (?:the )?year|early next year|sometime (?:next|this) (?:month|year|week)|whenever|no rush|flexible)\b/gi, make: () => "vague" },
];

/**
 * Find dates in text. `ref` is the message timestamp (or "now"); relative dates are resolved from it.
 * All arithmetic is done in UTC so results do not depend on the machine's timezone.
 */
export function findDates(text: string, ref: Date, order: DateOrder = "DMY"): DateHit[] {
  const raw: DateHit[] = [];
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = p.re.exec(text))) {
      const r = p.make(m, ref, order);
      if (r === null) continue;
      const start = m.index;
      const end = m.index + m[0].length;
      if (r === "vague") raw.push({ kind: "vague", text: m[0], start, end });
      else raw.push({ kind: "exact", iso: r, text: m[0], start, end });
    }
  }
  raw.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const out: DateHit[] = [];
  for (const h of raw) {
    const last = out[out.length - 1];
    if (last && h.start < last.end) continue; // keep the first / longest
    out.push(h);
  }
  return out;
}

export function refDate(timestamp: string | undefined, now: Date): Date {
  if (timestamp) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(timestamp);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

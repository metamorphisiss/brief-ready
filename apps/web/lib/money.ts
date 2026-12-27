import { buildQuote, namedPages, type Analysis, type Quote, type QuoteSettings } from "@/lib/engine";
import type { LockedQuote, Project } from "@/lib/projects";

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Whole days from today to the confirmed deadline, when there is one. */
export function daysToDeadline(a: Analysis, today: Date): number | undefined {
  const d = a.evaluation.byId["deadline.date"];
  if (!d || d.state !== "confirmed" || !d.value || !/^\d{4}-\d{2}-\d{2}$/.test(d.value)) return undefined;
  return Math.round((Date.parse(d.value + "T00:00:00") - Date.parse(isoDay(today) + "T00:00:00")) / 86_400_000);
}

/** The quote for a project: as it was sent or accepted, or else worked out from today's brief and rates. */
export function quoteFor(p: Project, a: Analysis, settings: QuoteSettings, today: Date): Quote {
  return p.quote?.locked?.quote ?? liveQuoteFor(p, a, settings, today);
}

/** What to keep when the quote is sent or accepted. One that is already locked stays as it was. */
export function lockQuote(p: Project, a: Analysis, settings: QuoteSettings, today: Date): LockedQuote {
  return p.quote?.locked ?? { quote: liveQuoteFor(p, a, settings, today), settings, rounds: p.quote?.revisionRounds ?? settings.includedRevisions };
}

/** Worked out from what the client has confirmed by now and the numbers the user set. */
export function liveQuoteFor(p: Project, a: Analysis, settings: QuoteSettings, today: Date): Quote {
  return buildQuote(a.evaluation, {
    settings,
    pages: p.quote?.pages,
    revisionRounds: p.quote?.revisionRounds,
    hoursOverride: p.quote?.hoursOverride,
    daysToDeadline: daysToDeadline(a, today),
  });
}

export { namedPages };

/** For tight spaces: ₹900, ₹45.5k, ₹1.2L, ₹1.5Cr. Cut down, never rounded up, so it does not claim more than there is. */
export function inrShort(n: number): string {
  const [size, unit] = n >= 1e7 ? [1e7, "Cr"] : n >= 1e5 ? [1e5, "L"] : n >= 1e3 ? [1e3, "k"] : [1, ""];
  return `₹${unit ? Math.floor((n * 10) / size) / 10 : Math.round(n)}${unit}`;
}

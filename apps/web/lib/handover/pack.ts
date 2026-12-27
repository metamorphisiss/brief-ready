import { buildBrief, PAGE, planTotals, ROUND, TBC, type Analysis } from "@/lib/engine";
import { agreedExtras, notInDeal, settled } from "@/lib/extras";
import { HOSTING_ROWS, hostingStatus, RENEWALS } from "@/lib/hosting";
import { isUpiId } from "@/lib/paymentReminder";
import type { Handover, Project } from "@/lib/projects";

/**
 * What the client sees on their handover page. The page shows this and nothing else, so anything
 * private (pastes, contacts, rates, hours, risk, open points) must never be added here.
 */
export interface Pack {
  projectName: string;
  clientName: string;
  fromName: string;
  /** YYYY-MM-DD */
  preparedOn: string;
  note: string;
  /** null: you left this part out. */
  agreed: { price?: number; acceptedOn?: string; lines: { label: string; text: string }[] } | null;
  files: { name: string; url: string }[] | null;
  hosting: {
    rows: { title: string; text: string }[];
    renewals: { label: string; date: string }[];
    /** Where each login was handed over. Never the login itself. */
    logins: { what: string; how: string; on?: string }[];
  } | null;
  payments: { rows: { label: string; amount: number; paid: boolean; date?: string }[]; paid: number; left: number; upiId?: string } | null;
}

export type PackPart = "agreed" | "files" | "hosting" | "payments";
export const PACK_PARTS: { id: PackPart; title: string }[] = [
  { id: "agreed", title: "What was agreed" },
  { id: "files", title: "Files" },
  { id: "hosting", title: "Hosting and domain" },
  { id: "payments", title: "Payments" },
];

export const PACK_LIMITS = { name: 120, text: 1000, note: 600, url: 1000, lines: 60, files: 40, rows: 40 } as const;

const clip = (s: string, max: number) => {
  const t = s.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};
/** The client's own words, marked as such like in the brief. */
const quoted = (s: string) => `“${s}”`;
const isDay = (s?: string): s is string => Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s));
/** The local day of an ISO time. */
export const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** A link the client can open safely: https, a real address, no login inside it. Null when it is not one. */
export function safeLink(raw: string): string | null {
  const s = raw.trim();
  if (!s || /\s/.test(s) || s.length > PACK_LIMITS.url) return null;
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`);
    if (u.protocol !== "https:" || u.username || u.password || !/\.[a-z\d-]{2,}$/i.test(u.hostname)) return null;
    return u.href.length > PACK_LIMITS.url ? null : u.href;
  } catch {
    return null;
  }
}

export type FullHandover = Handover & Required<Pick<Handover, "files" | "logins" | "hidden" | "note">>;
export const handoverOf = (p: Pick<Project, "handover">): FullHandover => ({ files: [], logins: [], hidden: [], note: "", ...p.handover });

/** The price line and the hosting part say these better, and an early budget next to the final price would confuse. */
const ELSEWHERE = new Set(["budget.amount"]);

function agreedPart(p: Project, a: Analysis): Pack["agreed"] {
  const lines: { label: string; text: string }[] = [];
  const extras = p.extras ?? [];
  const more = (kind: string) => extras.filter((x) => settled(x) && x.priceId === kind).reduce((t, x) => t + (x.qty ?? 1), 0);
  const agreedRounds = p.quote?.acceptedTotal !== undefined ? p.quote.locked?.rounds : undefined;
  const rounds = agreedRounds === undefined ? undefined : agreedRounds + more(ROUND);
  const cut = new Set((p.quote?.acceptedTotal !== undefined ? (p.quote.locked?.cut ?? []) : []).map((c) => c.id));
  // asked for later: listed as an extra if it was settled, and left off if it was not
  for (const id of notInDeal(p)) cut.add(id);
  const pagesMoved = cut.has("pages") || extras.some((x) => x.priceId === PAGE);
  if (pagesMoved) for (const id of ["pages.count", "pages.list"]) cut.add(id);
  if (cut.has("rush") || extras.some((x) => x.status === "agreed" && x.newDate)) cut.add("deadline.date");
  for (const s of buildBrief(a, { projectName: p.name }, p.overrides).sections) {
    if (["summary", "hosting", "responsibilities", "open"].includes(s.id)) continue;
    if (s.override !== undefined) {
      // your own wording, minus any line that still says the point is open
      const text = s.override.split("\n").filter((l) => !l.includes(TBC)).join("\n").trim();
      // a rewritten budget is a note to yourself as often as not
      if (text && s.id !== "budget") lines.push({ label: s.title, text });
      continue;
    }
    for (const l of s.lines) {
      if ((l.state !== "confirmed" && l.state !== "ruled_out") || !l.nodeId || ELSEWHERE.has(l.nodeId)) continue;
      if (l.nodeId === "revisions.rounds" && rounds !== undefined) continue;
      if (cut.has(l.nodeId)) continue; // taken out to lower the price
      lines.push({ label: l.label, text: l.items ? l.items.map(quoted).join("\n") : l.text === l.quote ? quoted(l.text) : l.text });
    }
  }
  const pages = pagesMoved ? p.quote?.locked?.quote.lines.find((l) => l.id === "pages")?.label : undefined;
  if (pages) lines.push({ label: "Pages", text: `${pages} in the price` });
  if (rounds !== undefined) lines.push({ label: "Rounds of changes", text: `${rounds} included in the price` });
  for (const x of extras) if (settled(x) && x.priceId !== ROUND) lines.push({ label: "Added later", text: x.status === "free" ? `${x.label}, at no extra charge` : x.label });
  return {
    price: p.quote?.acceptedTotal === undefined ? undefined : p.quote.acceptedTotal + agreedExtras(p),
    acceptedOn: p.quote?.acceptedAt ? dayOf(p.quote.acceptedAt) : undefined,
    lines: lines
      .filter((l) => l.text.trim())
      .slice(0, PACK_LIMITS.lines)
      .map((l) => ({ label: clip(l.label, PACK_LIMITS.name), text: clip(l.text, PACK_LIMITS.text) })),
  };
}

function hostingPart(p: Project, a: Analysis, h: FullHandover): Pack["hosting"] {
  const rows = HOSTING_ROWS.flatMap((r) => {
    if (hostingStatus(p, a, r) !== "settled") return [];
    const said = r.node ? a.evaluation.byId[r.node] : undefined;
    const text = p.hosting?.[r.id]?.note.trim() || (said?.state === "confirmed" ? said.value || (said.evidence ? quoted(said.evidence.quote) : "") : "");
    return text ? [{ title: r.title, text: clip(text, PACK_LIMITS.text) }] : [];
  });
  const renewals = (p.reminders ?? [])
    .filter((r) => r.kind === "renewal" && !r.done && isDay(r.date))
    // a reminder can hold a private note, so only the known names are shown
    .map((r) => ({ label: RENEWALS.find((x) => x === r.text) ?? RENEWALS[0], date: r.date }))
    .sort((x, y) => x.date.localeCompare(y.date))
    .slice(0, PACK_LIMITS.rows);
  const logins = h.logins
    .filter((l) => l.what.trim() && l.how.trim())
    .slice(0, PACK_LIMITS.rows)
    .map((l) => ({ what: clip(l.what, PACK_LIMITS.name), how: clip(l.how, PACK_LIMITS.name), on: isDay(l.on) ? l.on : undefined }));
  return { rows, renewals, logins };
}

function paymentsPart(p: Project, h: FullHandover): Pack["payments"] {
  const plan = p.plan ?? [];
  const t = planTotals(plan, "");
  const upi = h.upiId?.trim() ?? "";
  return {
    rows: plan.slice(0, PACK_LIMITS.rows).map((m) => {
      const paid = m.status === "paid";
      const date = paid ? m.paidAt : m.due;
      return { label: clip(m.label, PACK_LIMITS.name) || "Payment", amount: m.amount, paid, date: isDay(date) ? date : undefined };
    }),
    paid: t.paid,
    left: t.outstanding,
    upiId: t.outstanding > 0 && isUpiId(upi) ? upi : undefined,
  };
}

/** The client's page, worked out from the project as it is now. Pure: no network, no AI. */
export function buildPack(p: Project, a: Analysis, o: { today: string; myName?: string }): Pack {
  const h = handoverOf(p);
  const show = (part: PackPart) => !h.hidden.includes(part);
  return {
    projectName: clip(p.name, PACK_LIMITS.name) || "Your project",
    clientName: clip(p.clientName, PACK_LIMITS.name),
    fromName: clip(h.fromName ?? o.myName ?? "", PACK_LIMITS.name),
    preparedOn: o.today,
    note: clip(h.note, PACK_LIMITS.note),
    agreed: show("agreed") ? agreedPart(p, a) : null,
    files: show("files")
      ? h.files.flatMap((f) => {
          const url = safeLink(f.url);
          return url ? [{ name: clip(f.name, PACK_LIMITS.name) || "File", url }] : [];
        }).slice(0, PACK_LIMITS.files)
      : null,
    hosting: show("hosting") ? hostingPart(p, a, h) : null,
    payments: show("payments") ? paymentsPart(p, h) : null,
  };
}

/** The same text for the same content, whatever day it was prepared. Tells whether the client's page is behind. */
export const packKey = (pack: Pack) => JSON.stringify({ ...pack, preparedOn: "" });

const SECRET = /\b(?:pass(?:word|code)?|pwd|pin|otp)\b\s*(?:is\b|[:=])\s*\S/i;

/** Things worth fixing before the client sees the page. None of them stops you. */
export function packGaps(pack: Pack, a: Analysis): string[] {
  const out: string[] = [];
  if (SECRET.test([pack.note, ...(pack.hosting?.rows.map((r) => r.text) ?? []), ...(pack.hosting?.logins.flatMap((l) => [l.what, l.how]) ?? []), ...(pack.agreed?.lines.map((l) => l.text) ?? [])].join("\n"))) {
    out.push("Something here looks like a password. Take it out and hand it over another way.");
  }
  if (pack.agreed) {
    if (pack.agreed.price === undefined) out.push("No quote was accepted, so no price is shown.");
    // the Hosting tab, the accepted price and the payment plan settle these outside the chat
    const settled = new Set([
      ...(pack.agreed.price !== undefined ? ["budget.amount"] : []),
      ...(pack.payments?.rows.length ? ["payment.terms"] : []),
      ...(pack.agreed.lines.some((l) => l.label === "Rounds of changes") ? ["revisions.rounds"] : []),
      ...HOSTING_ROWS.flatMap((r) => (r.node && pack.hosting?.rows.some((x) => x.title === r.title) ? [r.node] : [])),
    ]);
    const open = a.evaluation.nodes.filter((n) => n.blocks && !settled.has(n.id) && (n.state === "missing" || n.state === "unclear")).map((n) => n.label);
    if (open.length) out.push(`Never settled, so left out: ${open.join(", ")}.`);
  }
  if (pack.files && !pack.files.length) out.push("No file links yet.");
  if (pack.hosting) {
    if (!pack.hosting.rows.length) out.push("Nothing is settled under Hosting and domain.");
    if (!pack.hosting.renewals.length) out.push("No renewal date for the domain or hosting.");
    if (!pack.hosting.logins.length) out.push("No note on where the logins were handed over.");
  }
  if (pack.payments && !pack.payments.rows.length) out.push("There is no payment plan, and the page will say so.");
  return out;
}

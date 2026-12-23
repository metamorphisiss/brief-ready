import type { Analysis } from "./analyse";
import { saidList, saidWords, type NodeResult } from "./tree/evaluate";
import type { NodeState } from "./types";

export interface BriefLine {
  label: string;
  /** What goes in the brief. "To be confirmed" when the point is not settled. */
  text: string;
  state: NodeState | "info";
  nodeId?: string;
  /** The separate things the client said, when the text joins more than one. */
  items?: string[];
  /** The client's exact words behind it, when there are any. */
  quote?: string;
  /** True for "To be confirmed" lines (shown with a lemon marker). */
  tbc: boolean;
}

export interface BriefSection {
  id: string;
  title: string;
  /** The heading this section sits under, shared with its neighbours. */
  group?: string;
  lines: BriefLine[];
  /** The user's own text for this section. It replaces the generated lines and survives re-analysis. */
  override?: string;
}

export interface Brief {
  title: string;
  sections: BriefSection[];
}

export interface BriefMeta {
  projectName: string;
  clientName?: string;
  projectTypeLabel?: string;
}

export const TBC = "To be confirmed";

const SECTIONS: { id: string; title: string; group?: string; nodes: (n: NodeResult) => boolean }[] = [
  { id: "pages", title: "Pages", group: "Deliverables", nodes: (n) => n.component === 1 },
  { id: "features", title: "Features", group: "Deliverables", nodes: (n) => n.component === 2 },
  { id: "look", title: "Look", nodes: (n) => n.component === 3 },
  { id: "content", title: "Content", nodes: (n) => n.component === 4 },
  { id: "timeline", title: "Timeline", nodes: (n) => n.component === 5 },
  { id: "budget", title: "Budget and payment", nodes: (n) => n.component === 6 },
  { id: "hosting", title: "Hosting and domain", nodes: (n) => n.component === 7 },
  { id: "revisions", title: "Revisions and sign-off", nodes: (n) => n.component === 8 },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SYMBOL: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };

/** "2026-01-15" → "15 Jan 2026"; "40000-50000 INR" → "₹40,000–50,000"; anything else unchanged. */
export function formatValue(value: string): string {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (d) return `${Number(d[3])} ${MONTHS[Number(d[2]) - 1]} ${d[1]}`;
  const a = /^(\d+)(?:-(\d+))? ([A-Z]{3})$/.exec(value);
  if (a) {
    const sym = SYMBOL[a[3]] ?? `${a[3]} `;
    const fmt = (n: string) => Number(n).toLocaleString("en-IN");
    return a[2] ? `${sym}${fmt(a[1])}–${fmt(a[2])}` : `${sym}${fmt(a[1])}`;
  }
  return value;
}

function lineFor(n: NodeResult): BriefLine {
  const quote = n.state === "confirmed" ? saidWords(n) || undefined : n.evidence?.quote;
  if (n.state === "confirmed") {
    const said = n.value ? [] : saidList(n);
    const items = said.length > 1 ? said : undefined;
    return { label: n.label, text: n.value ? formatValue(n.value) : (quote ?? ""), items, state: n.state, nodeId: n.id, quote, tbc: false };
  }
  if (n.state === "ruled_out") {
    return { label: n.label, text: "Not needed", state: n.state, nodeId: n.id, quote, tbc: false };
  }
  return { label: n.label, text: TBC, state: n.state, nodeId: n.id, quote, tbc: true };
}

/**
 * The brief: only Confirmed and Ruled out details are filled in. Everything else reads
 * "To be confirmed". Blocking points always appear; optional points appear once they come up.
 */
export function buildBrief(a: Analysis, meta: BriefMeta, overrides: Record<string, string> = {}): Brief {
  const nodes = a.evaluation.nodes;
  const sections: BriefSection[] = [];
  const r = a.evaluation.readiness;

  sections.push({
    id: "summary",
    title: "Summary",
    lines: [
      { label: "Project", text: meta.projectName, state: "info", tbc: false },
      ...(meta.clientName ? [{ label: "Client", text: meta.clientName, state: "info" as const, tbc: false }] : []),
      ...(meta.projectTypeLabel ? [{ label: "Type", text: meta.projectTypeLabel, state: "info" as const, tbc: false }] : []),
      { label: "Ready to quote", text: `${r.settled} of ${r.total} parts settled`, state: "info", tbc: false },
    ],
  });

  // pages and features are the deliverables; a section of its own only holds text the user wrote there
  if (overrides.deliverables !== undefined) sections.push({ id: "deliverables", title: "Deliverables", lines: [] });

  for (const s of SECTIONS) {
    const inSection = nodes.filter(s.nodes);
    const lines = inSection.filter((n) => n.blocks || n.state !== "missing").map(lineFor);
    sections.push({ id: s.id, title: s.title, group: s.group, lines });
  }

  sections.push({
    id: "responsibilities",
    title: "Responsibilities",
    lines: a.extraction.responsibilities.length
      ? a.extraction.responsibilities.map((x) => ({
          label: x.who === "client" ? "Client" : "Me",
          text: x.what,
          state: "info" as const,
          quote: x.quote,
          tbc: false,
        }))
      : [{ label: "Responsibilities", text: TBC, state: "missing" as const, tbc: true }],
  });

  const open = nodes.filter((n) => n.state === "missing" || n.state === "unclear");
  const ordered = [...open.filter((n) => n.blocks), ...open.filter((n) => !n.blocks && n.state === "unclear")];
  sections.push({
    id: "open",
    title: "Open questions",
    lines: ordered.length
      ? ordered.map((n) => ({ label: n.label, text: n.ask.short, state: n.state, nodeId: n.id, tbc: false }))
      : [{ label: "Nothing open", text: "Every blocking point is settled.", state: "info" as const, tbc: false }],
  });

  for (const s of sections) if (overrides[s.id] !== undefined) s.override = overrides[s.id];
  return { title: `Brief: ${meta.projectName}`, sections };
}

function sectionBody(s: BriefSection, md: boolean): string[] {
  if (s.override !== undefined) return [s.override];
  return s.lines.map((l) => {
    const tail = md && l.quote && l.state === "confirmed" && l.text !== l.quote ? ` _(“${l.quote}”)_` : "";
    return md ? `- **${l.label}:** ${l.text}${tail}` : `${l.label}: ${l.text}`;
  });
}

/** True for the first section of a group, which carries the group's heading. */
export const opensGroup = (b: Brief, i: number) => {
  const group = b.sections[i].group;
  const before = b.sections[i - 1];
  return group !== undefined && before?.group !== group && before?.title !== group;
};

export function briefToText(b: Brief): string {
  const body = b.sections.flatMap((s, i) => [...(opensGroup(b, i) ? [s.group!.toUpperCase()] : []), s.title.toUpperCase(), ...sectionBody(s, false), ""]);
  return [b.title, "", ...body].join("\n").trimEnd();
}

export function briefToMarkdown(b: Brief): string {
  const body = b.sections.flatMap((s, i) => [...(opensGroup(b, i) ? [`## ${s.group}`, ""] : []), `${s.group ? "###" : "##"} ${s.title}`, "", ...sectionBody(s, true), ""]);
  return [`# ${b.title}`, "", ...body].join("\n").trimEnd();
}

/** Confirmed items are tick-able deliverables; anything Missing or Unclear is an open item. */
export function checklistText(a: Analysis): string {
  const lines: string[] = [];
  for (const n of a.evaluation.nodes) {
    if (n.state === "confirmed") lines.push(`[x] ${n.label}: ${n.value ? formatValue(n.value) : saidWords(n)}`);
    else if ((n.state === "missing" || n.state === "unclear") && (n.blocks || n.state === "unclear")) lines.push(`[ ] ${n.label}: ${TBC}`);
  }
  return lines.join("\n");
}

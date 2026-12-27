import type { Analysis } from "@/lib/engine";
import { DEFAULT_ASSET_FOLDERS, type Project } from "@/lib/projects";
import { HOSTING_ROWS, hostingStatus } from "@/lib/hosting";

export type Phase = "planning" | "building" | "revision" | "deployment";

export const PHASES: { id: Phase; title: string }[] = [
  { id: "planning", title: "Planning" },
  { id: "building", title: "Building" },
  { id: "revision", title: "Revision" },
  { id: "deployment", title: "Deployment" },
];

export interface Task {
  id: string;
  phase: Phase;
  text: string;
  done: boolean;
  /** True when the app ticked it from what is already in the project, so it cannot be unticked here. */
  auto: boolean;
  /** A task the user typed. */
  own?: boolean;
}

/** Every task for a project, worked out from its current state, then the user's ticks and own tasks on top. */
export function tasksFor(p: Project, a: Analysis, includedRevisions: number): Task[] {
  const ticks = p.todo?.ticks ?? {};
  const out: Task[] = [];
  const add = (phase: Phase, id: string, text: string, auto = false) => out.push({ id, phase, text, auto, done: auto || !!ticks[id] });
  const moved = p.stage === "delivered" || p.stage === "paid";
  const plan = p.plan ?? [];

  // planning: get the brief, the money and the files straight
  for (const c of a.evaluation.readiness.components) add("planning", `settle:${c.id}`, `Settle ${c.name.toLowerCase()}`, c.settled);
  add("planning", "quote:send", "Send the quote", !!(p.quote?.sentAt || p.quote?.acceptedAt));
  add("planning", "quote:accept", "Quote accepted", !!p.quote?.acceptedAt || p.stage !== "quote");
  add("planning", "deposit", "Deposit received", plan.length > 1 && plan[0].status === "paid");
  const folders = p.assets ?? DEFAULT_ASSET_FOLDERS();
  add("planning", "assets", "Collect the client's files", folders.every((f) => f.status === "received" || f.status === "saved"));

  const cut = new Set((p.quote?.locked?.cut ?? []).map((c) => c.id)); // taken out while negotiating

  // building: one task per page and feature the client confirmed
  const pages = a.evaluation.byId["pages.list"];
  const names = pages?.state === "confirmed" && pages.value ? pages.value.split(/,|\band\b|&/i).map((s) => s.trim()).filter(Boolean) : [];
  for (const n of cut.has("pages") ? [] : names) add("building", `page:${n.toLowerCase()}`, `Build the ${n} page`, moved);
  // fewer pages than the client named: which ones stay is between you and them
  const agreed = cut.has("pages") ? p.quote?.locked?.quote.lines.find((l) => l.id === "pages")?.label : undefined;
  if (!names.length || agreed) add("building", "pages", agreed ? `Build the ${agreed} you agreed` : "Build the pages", moved);
  for (const n of a.evaluation.nodes) {
    if (n.component === 2 && n.state === "confirmed" && n.id !== "features.core" && !cut.has(n.id)) add("building", `feature:${n.id}`, `Add: ${n.label.toLowerCase()}`, moved);
  }
  add("building", "content", "Add the client's text and images", moved);
  add("building", "devices", "Check it on a phone and a laptop", moved);

  // revision: as many rounds as the client expects
  const asked = parseInt(a.evaluation.byId["revisions.rounds"]?.value ?? "", 10);
  const rounds = Math.min(6, Math.max(1, Number.isFinite(asked) ? asked : includedRevisions));
  add("revision", "preview", "Send a preview link to the client", moved);
  for (let i = 1; i <= rounds; i++) add("revision", `round:${i}`, `Revision round ${i}`, moved);
  add("revision", "signoff", "Client signs off", moved);

  // deployment: hosting rows, publishing, money, handover
  for (const r of HOSTING_ROWS) add("deployment", `host:${r.id}`, `Sort out ${r.title.toLowerCase()}`, hostingStatus(p, a, r) === "settled");
  add("deployment", "publish", "Publish the site", moved);
  add("deployment", "final", "Final payment received", p.stage === "paid" || (plan.length > 0 && plan.every((m) => m.status === "paid")));
  add("deployment", "handover", "Hand over accounts and files", p.stage === "paid" || !!p.handover?.link);

  for (const t of p.todo?.own ?? []) out.push({ id: t.id, phase: t.phase, text: t.text, done: t.done, auto: false, own: true });
  return out;
}

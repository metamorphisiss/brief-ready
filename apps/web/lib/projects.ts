"use client";

import { useSyncExternalStore } from "react";
import { accountKey } from "@/lib/account";
import type { StoredAi } from "@/lib/ai/client";
import type { Channel, ProjectType, Role, ShareQuestion, SourceType, TopicId } from "@/lib/engine";
import { answersToPaste, type Milestone, type Quote, type QuoteSettings, type Room, type ShareAnswer } from "@/lib/engine";
import { addDays } from "@/lib/days";
import { closeHandovers } from "@/lib/handover/client";
import { closeShareLinks } from "@/lib/share/revoke";

export type Stage = "quote" | "active" | "delivered" | "paid";

export interface StoredPaste {
  id: string;
  /** ISO time the user pasted it. */
  at: string;
  text: string;
  sourceType?: SourceType;
  /** source.start of dropped lines the user chose to keep. */
  restore?: number[];
  /** The reply was pasted in answer to this topic. */
  topic?: TopicId;
  /** Where it came from: the user pasting (default) or a client answering on their link. */
  source?: "client_link";
}

/** The client link for a project. The owner key is kept with it, so the link can be managed from any of your devices. */
export interface ShareLink {
  token: string;
  ownerKey: string;
  expiresAt: string;
  questions: ShareQuestion[];
  /** Submission ids already added as pastes. */
  ingested: string[];
  revoked?: boolean;
  inactiveReason?: "revoked" | "expired" | "missing";
}

/** A message the user drafted (copied or opened) for the client. */
export interface SentDraft {
  id: string;
  topic: TopicId;
  channel: Channel;
  text: string;
  /** ISO time it was drafted. */
  at: string;
  /** ISO time the user marked it as sent. */
  sentAt?: string;
}

export type AssetStatus = "not_asked" | "asked" | "partial" | "received" | "saved";

export interface AssetFolder {
  id: string;
  name: string;
  status: AssetStatus;
  /** ISO time the client was asked. */
  askedAt?: string;
  /** File names and sizes only. The files themselves stay on the user's device. */
  files: { name: string; size: number }[];
}

/** A quote as the client got it. Later changes to rates, dates or messages do not touch it. */
export interface LockedQuote {
  quote: Quote;
  /** The rates and terms it was worked out with. */
  settings: QuoteSettings;
  rounds: number;
  /** Work taken out while negotiating, by quote line id. The client's messages still mention it, but it is not in the deal. */
  cut?: { id: string; label: string }[];
  /** YYYY-MM-DD, when the date was moved to drop the rush fee. */
  deliverBy?: string;
}

export interface StoredQuote {
  /** Pages to price, when the user changed the number the client named. */
  pages?: number;
  revisionRounds?: number;
  hoursOverride?: Record<string, number>;
  /** ISO time the user marked the quote as sent. */
  sentAt?: string;
  /** Set when the quote is sent or accepted. Quotes sent before this existed do not have it. */
  locked?: LockedQuote;
  /** Prices the client had before this one, oldest first. */
  offers?: { at: string; locked: LockedQuote }[];
  /** The most to take off this quote, when it differs from Settings. Private. */
  room?: Room;
  /** The total at the moment it was accepted. */
  acceptedTotal?: number;
  acceptedAt?: string;
}

/** Work the client asked for after accepting the quote, and what you decided. */
export interface Extra {
  id: string;
  label: string;
  /** The client's words, when it came from a message. */
  quote?: string;
  /** What it was priced as, see the engine's `priceChoices`. */
  priceId?: string;
  qty?: number;
  /** What it costs, or for free work what it would have cost. 0 when it only needs time. */
  amount: number;
  /** More days it needs. */
  days?: number;
  /** asked: you told the client and wait for a yes. */
  status: "asked" | "agreed" | "declined" | "free" | "included";
  at: string;
  /** Set when the client agrees: the delivery date after it, and the one before. YYYY-MM-DD */
  newDate?: string;
  oldDate?: string;
}

export type ReminderKind = "reminder" | "delivery" | "payment" | "renewal";

export interface Reminder {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  text: string;
  kind: ReminderKind;
  done?: boolean;
}

export type HostingStatus = "missing" | "asked" | "settled";
export interface HostingItem {
  status: HostingStatus;
  note: string;
}

export type BoardReaction = "none" | "liked" | "unsure" | "no";
export interface BoardItem {
  id: string;
  kind: "layout" | "palette";
  /** Key into the built-in library. */
  ref: string;
  reaction: BoardReaction;
  comment?: string;
}

export type TodoPhase = "planning" | "building" | "revision" | "deployment";
export interface TodoState {
  /** Ticks on the tasks the app lists, by task id. */
  ticks: Record<string, boolean>;
  /** Tasks the user added. */
  own: { id: string; phase: TodoPhase; text: string; done: boolean }[];
}

/** What goes on the client's handover page besides what the project already holds. Never holds passwords. */
export interface Handover {
  files?: { id: string; name: string; url: string }[];
  /** Where each login was handed over, not the login. */
  logins?: { id: string; what: string; how: string; on?: string }[];
  /** Parts left off the page. */
  hidden?: ("agreed" | "files" | "hosting" | "payments")[];
  note?: string;
  fromName?: string;
  /** Set only when the user ticks it for this pack. */
  upiId?: string;
  /** The page the client has. The owner key is kept with it, so it can be managed from any of your devices. */
  link?: { token: string; ownerKey: string; expiresAt: string; updatedAt: string; sentAt?: string; /** What the page shows, to tell when it is behind. */ shown: string };
}

export interface Project {
  todo?: TodoState;
  id: string;
  name: string;
  clientName: string;
  contact: string;
  projectType: ProjectType;
  stage: Stage;
  createdAt: string;
  /** "Which one is you?": remembered per project. */
  roles: Record<string, Role>;
  pastes: StoredPaste[];
  /** The user's own wording per brief section. Never overwritten by a re-analysis. */
  overrides: Record<string, string>;
  /** Older saved projects do not have this. */
  drafts?: SentDraft[];
  /** The last validated AI answer. It applies only while the masked paste still matches its hash. */
  ai?: StoredAi;
  share?: ShareLink;
  /** Folders for what the client owes you (and what you keep). Older projects get the default set. */
  assets?: AssetFolder[];
  quote?: StoredQuote;
  extras?: Extra[];
  /** ISO time you last saved an answer about extra work. Older messages are not raised again. */
  extrasSeenAt?: string;
  /** Payment plan rows. Created when the quote is accepted. */
  plan?: Milestone[];
  reminders?: Reminder[];
  /** Hosting and domain checklist, by row id. Never holds passwords. */
  hosting?: Record<string, HostingItem>;
  board?: BoardItem[];
  handover?: Handover;
  /** History entry keys (version:nodeId) of conflicts the user has settled. */
  resolved?: string[];
  demo?: boolean;
  /** Set on the ready-made projects of the shared demo account: the day it was made, YYYY-MM-DD. */
  sampleDay?: string;
}

const KEY = "briefready.projects.v1";
let cache: Project[] | null = null;
let cacheKey = "";
const listeners = new Set<() => void>();

function read(): Project[] {
  if (cache && cacheKey === accountKey(KEY)) return cache;
  cacheKey = accountKey(KEY);
  try {
    const raw = localStorage.getItem(cacheKey);
    cache = raw ? (JSON.parse(raw) as Project[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

type WriteListener = (before: Project[], after: Project[]) => void;
let written: WriteListener | null = null;
/** Told about every change made here, so it can be sent to the account. */
export function onProjectsWritten(listener: WriteListener) {
  written = listener;
}

function write(next: Project[]) {
  const before = read();
  store(next);
  written?.(before, next);
}

/** Puts in what came from the account. Not a change to send back. */
export function replaceProjects(next: Project[]) {
  store(next);
}

export const readProjects = () => read();

let waiting = false;
/** While true, the screens show "loading": the account's copy is not in yet. */
export function setProjectsWaiting(value: boolean) {
  if (waiting === value) return;
  waiting = value;
  listeners.forEach((l) => l());
}

const snapshot = () => (waiting ? null : read());

let storageFull = false;
/** True while the browser would not take the latest copy: what is on screen is then only in this tab. */
export const isStorageFull = () => storageFull;

function store(next: Project[]) {
  cache = next;
  cacheKey = accountKey(KEY);
  try {
    localStorage.setItem(cacheKey, JSON.stringify(next));
    storageFull = false;
  } catch {
    // storage full or blocked: keep working in memory for this session, and say so
    storageFull = true;
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === accountKey(KEY)) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** `null` until the browser has loaded the saved projects (and during server rendering). */
export function useProjects(): Project[] | null {
  return useSyncExternalStore(subscribe, snapshot, () => null as Project[] | null) ?? null;
}

export function useStorageFull(): boolean {
  return useSyncExternalStore(subscribe, isStorageFull, () => false);
}

export function useProject(id: string): Project | null | undefined {
  const all = useProjects();
  if (all === null) return undefined; // still loading
  return all.find((p) => p.id === id) ?? null; // null = not found
}

export const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()));

export function createProject(input: {
  name: string;
  clientName: string;
  contact: string;
  projectType: ProjectType;
  roles: Record<string, Role>;
  paste: { text: string; sourceType?: SourceType; restore?: number[] };
  demo?: boolean;
}): Project {
  const now = new Date().toISOString();
  const project: Project = {
    id: newId(),
    name: input.name,
    clientName: input.clientName,
    contact: input.contact,
    projectType: input.projectType,
    stage: "quote",
    createdAt: now,
    roles: input.roles,
    pastes: [{ id: newId(), at: now, ...input.paste }],
    overrides: {},
    demo: input.demo,
  };
  write([project, ...read()]);
  return project;
}

function update(id: string, fn: (p: Project) => Project) {
  const before = read();
  let changed = false;
  const next = before.map((p) => {
    if (p.id !== id) return p;
    const out = fn(p);
    if (out !== p) changed = true;
    return out;
  });
  if (changed) write(next);
}

export function addPaste(id: string, paste: Omit<StoredPaste, "id" | "at">, roles?: Record<string, Role>) {
  update(id, (p) => ({
    ...p,
    roles: roles ? { ...p.roles, ...roles } : p.roles,
    pastes: [...p.pastes, { id: newId(), at: new Date().toISOString(), ...paste }],
  }));
}

export function setRoles(id: string, roles: Record<string, Role>) {
  update(id, (p) => ({ ...p, roles: { ...p.roles, ...roles } }));
}

export function setProjectType(id: string, projectType: ProjectType) {
  update(id, (p) => ({ ...p, projectType }));
}

export function setOverride(id: string, section: string, text: string | null) {
  update(id, (p) => {
    const overrides = { ...p.overrides };
    if (text === null) delete overrides[section];
    else overrides[section] = text;
    return { ...p, overrides };
  });
}

/** Removes a project locally only. Prefer `deleteProjectWithShare` so its client link is turned off and cleared first. */
export function deleteProject(id: string) {
  write(read().filter((p) => p.id !== id));
}

/**
 * Turns off and empties the client links and handover pages of `projects`. Each one that closes is recorded
 * straight away, with its last answers saved, because the projects stay if another one fails.
 */
export async function closeProjectLinks(projects: Project[]): Promise<{ failed: number; closed: number }> {
  const [links, pages] = await Promise.all([
    closeShareLinks(projects, {
      keep: (p, subs) => subs.forEach((s) => ingestSubmission(p.id, s)),
      onClosed: (p, token) => markShareInactive(p.id, token, "revoked"),
    }),
    closeHandovers(projects, (p, token) =>
      update(p.id, (cur) => (cur.handover?.link?.token === token ? { ...cur, handover: { ...cur.handover, link: undefined } } : cur)),
    ),
  ]);
  return { failed: links.failed + pages.failed, closed: links.closed + pages.closed };
}

/**
 * Turns off and empties the project's client link and handover page before deleting the project.
 * Keeps the project if either could not be confirmed off, unless `force` is true.
 */
export async function deleteProjectWithShare(id: string, options?: { force?: boolean }): Promise<{ deleted: boolean; failed: number }> {
  const project = read().find((p) => p.id === id);
  if (!project) return { deleted: false, failed: 0 };
  const { failed } = await closeProjectLinks([project]);
  if (failed > 0 && !options?.force) return { deleted: false, failed };
  deleteProject(id);
  return { deleted: true, failed };
}

export function logDraft(id: string, d: Omit<SentDraft, "id" | "at">): string {
  const draftId = newId();
  update(id, (p) => ({ ...p, drafts: [...(p.drafts ?? []), { ...d, id: draftId, at: new Date().toISOString() }] }));
  return draftId;
}

export function markSent(id: string, draftId: string, sent: boolean) {
  update(id, (p) => ({
    ...p,
    drafts: (p.drafts ?? []).map((d) => (d.id === draftId ? { ...d, sentAt: sent ? new Date().toISOString() : undefined } : d)),
  }));
}

export function setProjectAi(id: string, ai: StoredAi | null) {
  update(id, (p) => {
    const next = { ...p };
    if (ai) next.ai = ai;
    else delete next.ai;
    return next;
  });
}

export function setShare(id: string, share: ShareLink | null) {
  update(id, (p) => {
    const next = { ...p };
    if (share) next.share = share;
    else delete next.share;
    return next;
  });
}

/** Marks the project's share link inactive only if it still matches `token` (avoids stale closure overwrites). */
export function markShareInactive(id: string, token: string, reason: "revoked" | "expired" | "missing") {
  update(id, (p) => {
    if (!p.share || p.share.token !== token) return p;
    return {
      ...p,
      share: {
        ...p.share,
        revoked: reason === "revoked" ? true : p.share.revoked,
        inactiveReason: reason,
      },
    };
  });
}

/** Adds one client-link submission as a pasted reply from the client (once: repeats are ignored). */
export function ingestSubmission(id: string, sub: { id: string; at: string; answers: ShareAnswer[] }): boolean {
  let added = false;
  update(id, (p) => {
    if (!p.share || p.share.ingested.includes(sub.id)) return p;
    added = true;
    const text = answersToPaste(p.share.questions, sub.answers, new Date(sub.at));
    return {
      ...p,
      share: { ...p.share, ingested: [...p.share.ingested, sub.id] },
      pastes: [...p.pastes, { id: newId(), at: sub.at, text, sourceType: "whatsapp", source: "client_link" }],
    };
  });
  return added;
}

export function resolveConflict(id: string, key: string, resolved: boolean) {
  update(id, (p) => {
    const set = new Set(p.resolved ?? []);
    if (resolved) set.add(key);
    else set.delete(key);
    return { ...p, resolved: [...set] };
  });
}

export function setStage(id: string, stage: Stage) {
  update(id, (p) => ({ ...p, stage }));
}


export const DEFAULT_ASSET_FOLDERS = (): AssetFolder[] => [
  { id: "logo", name: "Logo", status: "not_asked", files: [] },
  { id: "photos", name: "Photos", status: "not_asked", files: [] },
  { id: "copy", name: "Text and copy", status: "not_asked", files: [] },
  { id: "colours", name: "Brand colours", status: "not_asked", files: [] },
  { id: "quotes", name: "Quotes and contract", status: "saved", files: [] },
];

export function setAssets(id: string, assets: AssetFolder[]) {
  update(id, (p) => ({ ...p, assets }));
}

export function setQuote(id: string, patch: Partial<StoredQuote>) {
  update(id, (p) => ({ ...p, quote: { ...p.quote, ...patch } }));
}

/** The client has this price now, so it is kept as it is. */
export function sendQuote(id: string, locked: LockedQuote) {
  setQuote(id, { sentAt: new Date().toISOString(), locked });
}

/** Back to a working quote that follows the rates and the brief, to send again. Not once it is accepted. */
export function reviseQuote(id: string) {
  update(id, (p) => {
    if (!p.quote || p.quote.acceptedTotal !== undefined) return p;
    const quote = { ...p.quote };
    delete quote.sentAt;
    delete quote.locked;
    return { ...p, quote };
  });
}

/** A new price for a quote the client already has. The one they had is kept, so you can go back to it. */
export function offerPrice(id: string, next: LockedQuote) {
  update(id, (p) => {
    if (!p.quote?.locked || p.quote.acceptedTotal !== undefined) return p;
    const now = new Date().toISOString();
    return { ...p, quote: { ...p.quote, offers: [...(p.quote.offers ?? []), { at: p.quote.sentAt ?? now, locked: p.quote.locked }], locked: next, sentAt: now } };
  });
}

/** Back to the price before the last one. */
export function undoOffer(id: string) {
  update(id, (p) => {
    const last = p.quote?.offers?.at(-1);
    if (!last || p.quote?.acceptedTotal !== undefined) return p;
    return { ...p, quote: { ...p.quote, offers: p.quote!.offers!.slice(0, -1), locked: last.locked, sentAt: last.at } };
  });
}

/** Accept the quote: the project becomes Active and gets its payment plan. */
export function acceptQuote(id: string, locked: LockedQuote, plan: Milestone[]) {
  update(id, (p) => ({
    ...p,
    stage: p.stage === "quote" ? "active" : p.stage,
    quote: { ...p.quote, locked, acceptedTotal: locked.quote.total, acceptedAt: new Date().toISOString() },
    plan: p.plan?.length ? p.plan : plan,
  }));
}

/** Saves the plan. When every row is paid, the project is Paid. */
export function setPlan(id: string, plan: Milestone[]) {
  update(id, (p) => {
    const done = plan.length > 0 && plan.every((m) => m.status === "paid");
    return { ...p, plan, stage: done ? "paid" : p.stage === "paid" ? "delivered" : p.stage };
  });
}

const extraRow = (extraId: string) => `extra:${extraId}`;
const isExtraPaid = (p: Project, extraId: string) => p.plan?.some((m) => m.id === extraRow(extraId) && m.status === "paid") ?? false;

/** Records what you decided about work that was not in the deal. `seenAt` is when the messages were read, so one that arrives meanwhile is still raised. */
export function saveExtras(id: string, extras: Omit<Extra, "id" | "at">[], seenAt: string) {
  update(id, (p) => ({ ...p, extrasSeenAt: seenAt, extras: [...(p.extras ?? []), ...extras.map((x) => ({ ...x, id: newId(), at: seenAt }))] }));
}

/** The client said yes: the extra gets a payment of its own, and the date moves if it needs days. What was agreed before stays as it was. */
export function agreeExtra(id: string, extraId: string, day: string, delivery?: string) {
  update(id, (p) => {
    const x = p.extras?.find((e) => e.id === extraId);
    if (!x || x.status !== "asked") return p;
    const from = delivery && delivery > day ? delivery : day;
    const moved = x.days && delivery ? { oldDate: delivery, newDate: addDays(from, x.days) } : {};
    // what is due on delivery moves with it
    const plan = (p.plan ?? []).map((m) => (moved.newDate && m.status !== "paid" && m.due === delivery ? { ...m, due: moved.newDate } : m));
    const due = moved.newDate ?? (delivery && delivery > day ? delivery : day);
    if (x.amount > 0) plan.push({ id: extraRow(x.id), label: x.label, pct: 0, amount: x.amount, fixed: true, status: "planned", due });
    return {
      ...p,
      plan,
      stage: p.stage === "paid" && x.amount > 0 ? "delivered" : p.stage,
      extras: p.extras!.map((e) => (e.id === extraId ? { ...e, ...moved, status: "agreed" } : e)),
    };
  });
}

export function declineExtra(id: string, extraId: string) {
  update(id, (p) => ({ ...p, extras: p.extras?.map((e) => (e.id === extraId && e.status === "asked" ? { ...e, status: "declined" } : e)) }));
}

/** Back to waiting for an answer, or gone when there was nothing to wait for. Not once it is paid. */
export function undoExtra(id: string, extraId: string) {
  update(id, (p) => {
    const x = p.extras?.find((e) => e.id === extraId);
    if (!x || isExtraPaid(p, extraId)) return p;
    if (x.status !== "agreed" && x.status !== "declined") return { ...p, extras: p.extras!.filter((e) => e.id !== extraId) };
    // a later extra may have moved the date again: then it stays
    const back = x.newDate && !p.extras!.some((e) => e.id !== x.id && e.status === "agreed" && (e.newDate ?? "") > x.newDate!);
    const plan = p.plan?.filter((m) => m.id !== extraRow(extraId)).map((m) => (back && m.status !== "paid" && m.due === x.newDate ? { ...m, due: x.oldDate } : m));
    return { ...p, plan, extras: p.extras!.map((e) => (e.id === extraId ? { ...e, status: "asked", newDate: undefined, oldDate: undefined } : e)) };
  });
}

const patchRow = (id: string, rowId: string, patch: Partial<Milestone>) =>
  update(id, (p) => ({ ...p, plan: p.plan?.map((m) => (m.id === rowId ? { ...m, ...patch } : m)) }));

/** Marks one payment as paid. Returns an undo, which also gives back the stage the project had. */
export function markPaid(id: string, rowId: string, day: string): () => void {
  let before: { row: Milestone; stage: Stage } | null = null;
  update(id, (p) => {
    const row = p.plan?.find((m) => m.id === rowId);
    if (!row || row.status === "paid") return p;
    before = { row, stage: p.stage };
    const plan = p.plan!.map((m) => (m.id === rowId ? { ...m, status: "paid" as const, paidAt: day } : m));
    return { ...p, plan, stage: plan.every((m) => m.status === "paid") ? "paid" : p.stage };
  });
  return () => {
    const was = before;
    if (!was) return;
    update(id, (p) => ({ ...p, stage: p.stage === "paid" ? was.stage : p.stage, plan: p.plan?.map((m) => (m.id === rowId ? was.row : m)) }));
  };
}

export function markReminded(id: string, rowId: string, day: string) {
  patchRow(id, rowId, { remindedAt: day });
}

export function setDue(id: string, rowId: string, due: string) {
  patchRow(id, rowId, { due });
}

export function addReminder(id: string, r: Omit<Reminder, "id">) {
  update(id, (p) => ({ ...p, reminders: [...(p.reminders ?? []), { ...r, id: newId() }] }));
}
export function updateReminder(id: string, rid: string, patch: Partial<Reminder>) {
  update(id, (p) => ({ ...p, reminders: (p.reminders ?? []).map((r) => (r.id === rid ? { ...r, ...patch } : r)) }));
}
export function removeReminder(id: string, rid: string) {
  update(id, (p) => ({ ...p, reminders: (p.reminders ?? []).filter((r) => r.id !== rid) }));
}

export function setHostingItem(id: string, row: string, item: HostingItem) {
  update(id, (p) => ({ ...p, hosting: { ...p.hosting, [row]: item } }));
}

export function setHandover(id: string, patch: Partial<Handover>) {
  update(id, (p) => ({ ...p, handover: { ...p.handover, ...patch } }));
}

export function setBoard(id: string, board: BoardItem[]) {
  update(id, (p) => ({ ...p, board }));
}

/**
 * Projects saved in this browser before they belonged to an account move into the first account
 * that signs in here, and leave the shared list so no later account gets them too.
 */
export function adoptOldProjects() {
  const key = accountKey(KEY);
  if (key === KEY) return;
  try {
    const old = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Project[];
    if (!old.length) return;
    const mine = read();
    const have = new Set(mine.map((p) => p.id));
    write([...mine, ...old.filter((p) => !have.has(p.id))].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")));
    // empty the shared list only once every one is safely stored under the account
    const stored = new Set((JSON.parse(localStorage.getItem(key) ?? "[]") as Project[]).map((p) => p.id));
    if (old.every((p) => stored.has(p.id))) localStorage.setItem(KEY, "[]");
  } catch {
    // unreadable or storage blocked: the old list stays as it is
  }
}

/** Adds the demo account's ready-made projects, in place of older copies of the same ones. */
export function putSamples(samples: Project[]) {
  const ids = new Set(samples.map((p) => p.id));
  write([...read().filter((p) => !ids.has(p.id)), ...samples].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")));
}

/** Everything in this account, for the export button. */
export function exportAll(): string {
  return JSON.stringify(read(), null, 2);
}

export function deleteEverything() {
  write([]);
}

const todoOf = (p: Project): TodoState => ({ ticks: p.todo?.ticks ?? {}, own: p.todo?.own ?? [] });

export function tickTodo(id: string, taskId: string, done: boolean, own: boolean) {
  update(id, (p) => {
    const t = todoOf(p);
    return { ...p, todo: own ? { ...t, own: t.own.map((x) => (x.id === taskId ? { ...x, done } : x)) } : { ...t, ticks: { ...t.ticks, [taskId]: done } } };
  });
}
export function addTodo(id: string, phase: TodoPhase, text: string) {
  update(id, (p) => {
    const t = todoOf(p);
    return { ...p, todo: { ...t, own: [...t.own, { id: newId(), phase, text, done: false }] } };
  });
}
export function removeTodo(id: string, taskId: string) {
  update(id, (p) => {
    const t = todoOf(p);
    return { ...p, todo: { ...t, own: t.own.filter((x) => x.id !== taskId) } };
  });
}

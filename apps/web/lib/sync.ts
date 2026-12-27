"use client";

/**
 * Keeps the browser's copy of the projects and the account's copy the same. The browser copy is
 * what the screens read; every change is also sent to the account, and each load brings in what
 * other devices saved. A change the account has not received yet always wins over the account's copy.
 */
import { useSyncExternalStore } from "react";
import { accountKey } from "@/lib/account";
import { onProjectsWritten, readProjects, replaceProjects, setProjectsWaiting, type Project } from "@/lib/projects";

export interface Remote {
  list(): Promise<{ id: string; data: Project | null }[]>;
  /** `data: null` records that the project was deleted, so other devices drop their copy. */
  save(id: string, data: Project | null): Promise<void>;
}

export type SyncStatus = "off" | "saving" | "saved" | "error";

/** What the account has not received yet. Kept in storage so it survives closing the tab. */
const JOURNAL = "briefready.sync.v1";
interface Journal {
  dirty: string[];
  removed: string[];
}

/** In-memory fallback used only when localStorage rejects writes (e.g. quota full). */
const memoryJournals = new Map<string, Journal>();

function readJournal(key: string): Journal {
  const unsaved = memoryJournals.get(key);
  if (unsaved) return unsaved;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Journal>;
    return { dirty: saved.dirty ?? [], removed: saved.removed ?? [] };
  } catch {
    return { dirty: [], removed: [] };
  }
}

function writeJournal(key: string, journal: Journal) {
  try {
    localStorage.setItem(key, JSON.stringify(journal));
    memoryJournals.delete(key);
  } catch {
    // storage full or blocked: keep the journal in memory so edits still sync and are never overwritten
    memoryJournals.set(key, journal);
  }
}

function settle(key: string, list: keyof Journal, id: string) {
  const journal = readJournal(key);
  writeJournal(key, { ...journal, [list]: journal[list].filter((x) => x !== id) });
}

interface Connection {
  remote: Remote;
  key: string;
  again: boolean;
  running: Promise<void> | null;
}

let connection: Connection | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let status: SyncStatus = "off";
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((l) => l());
}

export const syncStatus = () => status;

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, syncStatus, () => "off" as SyncStatus);
}

onProjectsWritten((before, after) => {
  const key = accountKey(JOURNAL);
  const journal = readJournal(key);
  const dirty = new Set(journal.dirty);
  const removed = new Set(journal.removed);
  const old = new Map(before.map((p) => [p.id, p]));
  let changed = false;
  for (const p of after) {
    if (old.get(p.id) === p) continue;
    dirty.add(p.id);
    removed.delete(p.id);
    changed = true;
  }
  const kept = new Set(after.map((p) => p.id));
  for (const p of before) {
    if (kept.has(p.id)) continue;
    removed.add(p.id);
    dirty.delete(p.id);
    changed = true;
  }
  if (!changed) return;
  writeJournal(key, { dirty: [...dirty], removed: [...removed] });
  if (!connection) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 800);
});

export function connectSync(remote: Remote) {
  const key = accountKey(JOURNAL);
  if (connection?.key === key) return;
  connection = { remote, key, again: false, running: null };
  // show nothing until the account's copy is in, so nobody edits an out-of-date one
  setProjectsWaiting(true);
}

export function disconnectSync() {
  clearTimeout(timer);
  connection = null;
  setProjectsWaiting(false);
  setStatus("off");
}

/** True once another account or connection has taken over; the old work must stop. */
const stale = (c: Connection) => connection !== c || accountKey(JOURNAL) !== c.key;

export function syncNow(): Promise<void> {
  const c = connection;
  if (!c) return Promise.resolve();
  c.again = true;
  c.running ??= (async () => {
    while (c.again && !stale(c)) {
      c.again = false;
      setStatus("saving");
      try {
        await pass(c);
        if (!stale(c)) setStatus("saved");
      } catch {
        c.again = false;
        if (!stale(c)) setStatus("error");
      }
    }
    if (!stale(c)) setProjectsWaiting(false);
    c.running = null;
  })();
  return c.running;
}

async function pass(c: Connection) {
  const rows = await c.remote.list();
  if (stale(c)) return;
  merge(c.key, rows);
  setProjectsWaiting(false);

  let failure: unknown;
  const send = async (id: string, data: Project | null) => {
    try {
      await c.remote.save(id, data);
      return true;
    } catch (e) {
      failure = e; // one project that will not save must not hold back the others
      return false;
    }
  };

  for (const id of readJournal(c.key).removed) {
    const sent = await send(id, null);
    if (stale(c)) return;
    if (sent) settle(c.key, "removed", id);
  }
  for (const id of readJournal(c.key).dirty) {
    if (stale(c)) return;
    const project = readProjects().find((p) => p.id === id);
    if (!project) {
      settle(c.key, "dirty", id);
      continue;
    }
    const sent = await send(id, project);
    if (stale(c)) return;
    // edited again while it was on its way: leave it marked, the next pass sends the newer one
    if (sent && readProjects().find((p) => p.id === id) === project) settle(c.key, "dirty", id);
  }
  if (failure) throw failure;
}

/** The database reorders object keys, so compare with them sorted. */
const stable = (value: unknown) =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v,
  );

function merge(key: string, rows: { id: string; data: Project | null }[]) {
  const journal = readJournal(key);
  const dirty = new Set(journal.dirty);
  const account = new Map(rows.map((r) => [r.id, r.data]));
  const local = readProjects();
  const next: Project[] = [];

  for (const p of local) {
    if (!account.has(p.id)) dirty.add(p.id); // never reached the account
    const theirs = account.get(p.id);
    if (dirty.has(p.id)) next.push(p);
    else if (theirs) next.push(stable(p) === stable(theirs) ? p : theirs);
    // otherwise it was deleted on another device
  }

  const here = new Set(local.map((p) => p.id));
  for (const r of rows) {
    if (r.data && !here.has(r.id) && !journal.removed.includes(r.id)) next.push(r.data);
  }

  next.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  writeJournal(key, { dirty: [...dirty], removed: journal.removed });
  if (next.length !== local.length || next.some((p, i) => p !== local[i])) replaceProjects(next);
}

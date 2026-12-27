import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createProject, deleteEverything, onProjectsWritten, readProjects, setShare } from "@/lib/projects";
import { collectAll, collectAnswers } from "@/lib/share/collect";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const Q = [{ id: "q1", nodeId: "budget.amount", label: "Budget", topic: "Payment", text: "Budget?" }];
const sub = { id: "s1", at: "2026-12-20T10:00:00Z", answers: [{ questionId: "q1", text: "50k" }] };
let calls;
/** `reply` answers a poll for one token. */
const server = (reply) => {
  globalThis.fetch = async (_url, init) => {
    const b = JSON.parse(init.body);
    calls.push(`${b.action} ${b.token}`);
    return Response.json(b.action === "poll" ? reply(b.token) : { ok: true });
  };
};
const project = (name) => {
  const { id } = createProject({ name, clientName: "", contact: "", projectType: "informational", roles: {}, paste: { text: "We need 5 pages." } });
  setShare(id, { token: name, ownerKey: "k", expiresAt: "2026-12-21T00:00:00Z", questions: Q, ingested: [] });
  return id;
};
const get = (id) => readProjects().find((p) => p.id === id);
beforeEach(() => { deleteEverything(); calls = []; });

test("collects from every project with a working link, once each", async () => {
  const a = project("a");
  const b = project("b");
  createProject({ name: "none", clientName: "", contact: "", projectType: "informational", roles: {}, paste: { text: "Hi" } });
  server((t) => ({ ok: true, submissions: t === "b" ? [sub] : [] }));
  assert.deepEqual(await collectAll(), [{ id: b, name: "b", count: 1 }]);
  assert.deepEqual([get(a).pastes.length, get(b).pastes.length], [1, 2]);
  assert.deepEqual(await collectAll(), []); // the same answer is not added twice
  assert.deepEqual(calls.sort(), ["poll a", "poll a", "poll b", "poll b"]);
});
test("an expired link: saves the answer, marks the link, then clears the server", async () => {
  const a = project("a");
  server(() => ({ ok: false, reason: "expired", submissions: [sub] }));
  assert.equal((await collectAll())[0].count, 1);
  assert.deepEqual([get(a).pastes.length, get(a).share.inactiveReason, calls], [2, "expired", ["poll a", "clear a"]]);
  await collectAll();
  assert.equal(calls.length, 2); // a finished link is not asked about again
});
test("one failing link does not stop the others", async () => {
  project("a");
  project("b");
  server((t) => { if (t === "a") throw new TypeError("Failed to fetch"); return { ok: true, submissions: [sub] }; });
  assert.deepEqual((await collectAll()).map((x) => x.name), ["b"]);
});
test("never clears the server when the project is no longer here to hold the answers", async () => {
  const a = project("a");
  server(() => { deleteEverything(); return { ok: false, reason: "expired", submissions: [sub] }; });
  assert.equal(await collectAnswers(a, "a", "k"), 0);
  assert.deepEqual(calls, ["poll a"]);
});
test("polling an already-collected answer does not write projects or trigger sync", async () => {
  const a = project("a");
  server(() => ({ ok: true, submissions: [sub] }));
  assert.equal(await collectAnswers(a, "a", "k"), 1);

  let writes = 0;
  onProjectsWritten(() => { writes++; });
  try {
    assert.equal(await collectAnswers(a, "a", "k"), 0);
    assert.equal(writes, 0);
  } finally {
    onProjectsWritten(() => {});
  }
});

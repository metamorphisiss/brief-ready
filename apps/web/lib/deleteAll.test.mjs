import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { getAiPrefs, setAiPrefs, switchOwnProvider, updateOwnField } from "@/lib/ai/prefs";
import { deleteAllData, deleteAllDataWithLinks } from "@/lib/deleteAll";
import { getPrefs, setPrefs } from "@/lib/prefs";
import { createProject, deleteProjectWithShare, readProjects, setHandover, setShare } from "@/lib/projects";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  saved.clear();
});

test("deletes the projects, every provider's AI key and the saved AI answers, but keeps your rates", () => {
  createProject({ name: "Bakery", clientName: "Rohan", contact: "", projectType: "informational", roles: {}, paste: { text: "We need 5 pages." } });
  setAiPrefs({ mode: "own", own: updateOwnField(getAiPrefs().own, { key: "groq-secret" }) });
  setAiPrefs({ own: updateOwnField(switchOwnProvider(getAiPrefs().own, "anthropic"), { key: "claude-secret" }) });
  saved.set("briefready.ai.cache.v1", '{"h":{"output":"client words"}}');
  setPrefs({ myName: "Priya" });
  assert.match([...saved.values()].join(), /groq-secret[\s\S]*claude-secret|claude-secret[\s\S]*groq-secret/);

  deleteAllData();

  assert.doesNotMatch([...saved.values()].join(), /secret|client words|Rohan/);
  assert.deepEqual(readProjects(), []);
  assert.equal(getAiPrefs().own.key, "");
  assert.notEqual(getAiPrefs().mode, "own"); // that mode cannot work without a key
  assert.equal(getPrefs().myName, "Priya");
});

test("deleteAllDataWithLinks keeps data when a link cannot be turned off, and deletes once confirmed off", async () => {
  const p = createProject({ name: "Cafe", clientName: "Asha", contact: "", projectType: "informational", roles: {}, paste: { text: "Need a site." } });
  setShare(p.id, { token: "t1", ownerKey: "k1", expiresAt: "2030-01-01T00:00:00.000Z", questions: [], ingested: [] });

  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.deepEqual(await deleteAllDataWithLinks(), { deleted: false, failed: 1, closed: 0 });
  assert.equal(readProjects().length, 1);

  const actions = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    actions.push(`${body.action}:${body.token}`);
    return new Response(JSON.stringify({ ok: true, submissions: [] }));
  };
  assert.deepEqual(await deleteAllDataWithLinks(), { deleted: true, failed: 0, closed: 1 });
  assert.deepEqual(actions, ["revoke:t1", "clear:t1"]);
  assert.deepEqual(readProjects(), []);
});

test("deleteProjectWithShare turns off and clears the project link before removing only that project", async () => {
  const p1 = createProject({ name: "One", clientName: "A", contact: "", projectType: "informational", roles: {}, paste: { text: "Site 1." } });
  const p2 = createProject({ name: "Two", clientName: "B", contact: "", projectType: "informational", roles: {}, paste: { text: "Site 2." } });
  setShare(p1.id, { token: "p1", ownerKey: "k1", expiresAt: "2030-01-01T00:00:00.000Z", questions: [], ingested: [] });

  globalThis.fetch = async () => new Response("error", { status: 500 });
  assert.deepEqual(await deleteProjectWithShare(p1.id), { deleted: false, failed: 1 });
  assert.equal(readProjects().length, 2);

  const actions = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    actions.push(`${body.action}:${body.token}`);
    return new Response(JSON.stringify({ ok: true, submissions: [] }));
  };
  assert.deepEqual(await deleteProjectWithShare(p1.id), { deleted: true, failed: 0 });
  assert.deepEqual(actions, ["revoke:p1", "clear:p1"]);
  assert.deepEqual(readProjects().map((p) => p.id), [p2.id]);
});

/** Answers every link except the token "bad", which cannot be reached. */
function serveAllButBad() {
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.token === "bad") throw new TypeError("Failed to fetch");
    const submissions = body.action === "revoke" ? [{ id: "s1", at: "2026-12-27T10:00:00.000Z", answers: [{ questionId: "q1", text: "Five pages please" }] }] : [];
    return new Response(JSON.stringify({ ok: true, submissions }));
  };
}
const QUESTIONS = [{ id: "q1", nodeId: "n", label: "Pages", topic: "pages", text: "How many pages?" }];
const link = (token) => ({ token, ownerKey: "k", expiresAt: "2030-01-01T00:00:00.000Z", questions: QUESTIONS, ingested: [] });
const page = (token) => ({ token, ownerKey: "k", expiresAt: "2030-01-01T00:00:00.000Z", updatedAt: "", shown: "" });
const start = (name) => createProject({ name, clientName: "A", contact: "", projectType: "informational", roles: {}, paste: { text: "Site." } });

test("when one link fails, the links that did close keep their last answers and are marked off", async () => {
  const good = start("Good");
  const bad = start("Bad");
  setShare(good.id, link("good"));
  setShare(bad.id, link("bad"));
  serveAllButBad();
  assert.deepEqual(await deleteAllDataWithLinks(), { deleted: false, failed: 1, closed: 1 });
  const now = Object.fromEntries(readProjects().map((p) => [p.name, p]));
  assert.match(now.Good.pastes.at(-1).text, /Five pages please/);
  assert.equal(now.Good.share.revoked, true);
  assert.equal(now.Bad.share.revoked, undefined);
});

test("a project with one link that fails keeps the other's answers, and forgets a handover page that closed", async () => {
  const p = start("Two links");
  setShare(p.id, link("good"));
  setHandover(p.id, { link: page("bad") });
  serveAllButBad();
  assert.deepEqual(await deleteProjectWithShare(p.id), { deleted: false, failed: 1 });
  assert.match(readProjects()[0].pastes.at(-1).text, /Five pages please/);
  assert.equal(readProjects()[0].handover.link.token, "bad");

  setShare(p.id, link("bad"));
  setHandover(p.id, { link: page("good") });
  assert.deepEqual(await deleteProjectWithShare(p.id), { deleted: false, failed: 1 });
  assert.equal(readProjects()[0].handover.link, undefined);
  assert.equal(readProjects()[0].share.revoked, undefined);
});

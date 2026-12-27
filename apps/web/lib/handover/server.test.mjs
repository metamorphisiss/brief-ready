import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { closeHandovers } from "@/lib/handover/client";
import { closePack, createPack, findPack, openPack, PackTableMissing, purgeExpiredPacks, updatePack } from "@/lib/handover/server";
import { createProject, deleteProjectWithShare, readProjects, setHandover } from "@/lib/projects";
import { isOwner } from "@/lib/share/server";

const DAY = 86_400_000;
const PACK = { projectName: "Bakery", clientName: "", fromName: "", preparedOn: "2026-12-27", note: "", agreed: null, files: null, hosting: null, payments: null };
const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };
const realFetch = globalThis.fetch;

beforeEach(() => {
  delete process.env.SUPABASE_URL; // in memory, never a real database
  delete process.env.SUPABASE_SECRET_KEY;
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-27T10:00:00Z") });
});
afterEach(() => {
  mock.timers.reset();
  globalThis.fetch = realFetch;
});

test("opens for a year, and only the owner key counts as the owner", async () => {
  const { token, ownerKey } = await createPack(PACK);
  mock.timers.tick(364 * DAY);
  assert.equal((await openPack(token)).status, "ok");
  const rec = await findPack(token);
  assert.equal(isOwner(rec, ownerKey), true);
  assert.equal(isOwner(rec, token), false);
  mock.timers.tick(2 * DAY);
  assert.equal((await openPack(token)).status, "expired");
});
test("an expired page can be renewed on the same link, then is deleted after 30 days", async () => {
  const { token } = await createPack(PACK);
  mock.timers.tick(370 * DAY);
  assert.ok(await updatePack(token, PACK, true));
  assert.equal((await openPack(token)).status, "ok");
  mock.timers.tick(400 * DAY);
  await purgeExpiredPacks();
  assert.equal((await openPack(token)).status, "missing");
});
test("an update changes the page but not its end date", async () => {
  const { token, expiresAt } = await createPack(PACK);
  mock.timers.tick(DAY);
  assert.deepEqual(await updatePack(token, { ...PACK, note: "new" }, false), { expiresAt });
  assert.equal((await openPack(token)).pack.note, "new");
});
test("turning off empties the page, and an update cannot bring it back", async () => {
  const { token } = await createPack(PACK);
  await closePack(token);
  assert.equal((await findPack(token)).pack, null);
  assert.equal(await updatePack(token, PACK, true), null);
  assert.equal((await openPack(token)).status, "revoked");
});
test("with a database but no table it fails, instead of a page that vanishes on restart", async () => {
  process.env.SUPABASE_URL = "http://db.test";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  globalThis.fetch = async () => Response.json({ code: "PGRST205", message: "no table" }, { status: 404 });
  await assert.rejects(createPack(PACK), PackTableMissing);
});
test("deleting a project turns its page off first, and keeps the project when that fails", async () => {
  const p = createProject({ name: "Cafe", clientName: "", contact: "", projectType: "informational", roles: {}, paste: { text: "Need a site." } });
  setHandover(p.id, { link: { token: "t", ownerKey: "k", expiresAt: "", updatedAt: "", shown: "" } });
  globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
  assert.deepEqual(await deleteProjectWithShare(p.id), { deleted: false, failed: 1 });
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push([url, JSON.parse(init.body).action]); return Response.json({ ok: true }); };
  assert.deepEqual(await deleteProjectWithShare(p.id), { deleted: true, failed: 0 });
  assert.deepEqual(calls, [["/api/handover", "close"]]);
  assert.equal(readProjects().length, 0);
});
test("a page the server no longer has counts as off, a refusal does not", async () => {
  const one = [{ handover: { link: { token: "t", ownerKey: "k" } } }, {}];
  globalThis.fetch = async () => Response.json({ ok: false, reason: "missing" });
  assert.deepEqual(await closeHandovers(one), { failed: 0, closed: 1 });
  globalThis.fetch = async () => Response.json({ ok: false, reason: "forbidden" });
  assert.deepEqual(await closeHandovers(one), { failed: 1, closed: 0 });
});

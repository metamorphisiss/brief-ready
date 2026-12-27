import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { addSubmission, clearShare, createShare, find, lookup, purgeExpiredShares, revoke } from "@/lib/share/server";

const DAY = 86_400_000;
const QUESTIONS = [{ id: "q1", nodeId: "budget.amount", label: "Budget", topic: "Payment", text: "Budget?" }];
const ANSWERS = [{ questionId: "q1", text: "50k" }];
const realFetch = globalThis.fetch;

beforeEach(() => {
  delete process.env.SUPABASE_URL; // in memory, never a real database
  delete process.env.SUPABASE_SECRET_KEY;
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-01T10:00:00Z") });
});
afterEach(() => {
  mock.timers.reset();
  globalThis.fetch = realFetch;
});

const link = async () => (await createShare({ questions: QUESTIONS, fromName: "Priya", expiryDays: 14 })).token;
const answered = async () => {
  const token = await link();
  assert.ok(await addSubmission(await find(token), ANSWERS));
  return token;
};

test("answers can still be collected after the link expires", async () => {
  const token = await answered();
  mock.timers.tick(15 * DAY);
  assert.equal((await lookup(token)).status, "expired");
  await purgeExpiredShares();
  assert.equal((await find(token)).submissions.length, 1);
  assert.equal((await lookup(token)).status, "expired"); // still "expired" on a second visit
});
test("30 days after it expired, the link is deleted", async () => {
  const token = await answered();
  mock.timers.tick(45 * DAY);
  await purgeExpiredShares();
  assert.equal(await find(token), undefined);
});
test("turning a link off hands back every answer, again if asked twice", async () => {
  const token = await answered();
  assert.equal((await revoke(token)).length, 1);
  assert.equal((await lookup(token)).status, "revoked");
  assert.equal((await revoke(token)).length, 1);
});
test("clearing empties a dead link, and refuses a live one", async () => {
  const token = await answered();
  assert.equal(await clearShare(token), false);
  assert.equal((await find(token)).submissions.length, 1);
  await revoke(token);
  assert.equal(await clearShare(token), true);
  const s = await find(token);
  assert.deepEqual([s.fromName, s.questions, s.submissions], ["", [], []]);
});
test("an answer sent as the link is turned off is not reported as saved", async () => {
  const token = await link();
  const open = await find(token);
  await revoke(token);
  assert.equal(await addSubmission({ ...open, revoked: false }, ANSWERS), null);
  assert.equal((await find(token)).submissions.length, 0);
});

/** A pretend database that accepts the call; `row` is what is really in the table afterwards. */
function database(row) {
  process.env.SUPABASE_URL = "http://db.test";
  process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
  globalThis.fetch = async (url, init) => {
    if (!String(url).includes("/rpc/")) return Response.json(row ? [row(null)] : []);
    const sub = JSON.parse(init.body).p_submission;
    row = ((r) => () => r)(row(sub));
    return new Response(null, { status: 204 });
  };
}
const share = { token: "t", submissions: [], revoked: false, expiresAt: "2026-12-15T00:00:00Z" };
const stored = (sub, over) => ({ token: "t", owner_hash: "", created_at: "", expires_at: "2026-12-15T00:00:00Z", revoked: false, from_name: "", questions: [], submissions: sub ? [sub] : [], ...over });

test("database: saved only when the answer is really in the table", async () => {
  database((sub) => stored(sub));
  assert.ok(await addSubmission({ ...share }, ANSWERS));
  database(() => stored(null, { revoked: true })); // the database dropped it without an error
  assert.equal(await addSubmission({ ...share }, ANSWERS), null);
  database((sub) => stored(sub, { revoked: true })); // the older function wrote it into a dead link
  assert.equal(await addSubmission({ ...share }, ANSWERS), null);
});

// Run with `npm test` in apps/web (Node's own test runner, no extra packages).
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { closeShareLinks, revokeShareLink } from "./revoke.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const reply = (status, body) => {
  globalThis.fetch = async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
};

test("off when the server says it turned the link off", async () => {
  reply(200, { ok: true });
  assert.equal(await revokeShareLink("t", "k", () => {}), true);
});

for (const reason of ["revoked", "expired", "missing"]) {
  test(`off when the link was already dead on the server (${reason})`, async () => {
    reply(200, { ok: false, reason });
    assert.equal(await revokeShareLink("t", "k", () => {}), true);
  });
}

test("not off when the request never reached the server", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  assert.equal(await revokeShareLink("t", "k", () => {}), false);
});

test("not off when the server failed", async () => {
  reply(500, "Internal Server Error");
  assert.equal(await revokeShareLink("t", "k", () => {}), false);
});

test("not off when the server refused", async () => {
  reply(403, { ok: false, reason: "forbidden" });
  assert.equal(await revokeShareLink("t", "k", () => {}), false);
});

test("answers still waiting are kept before the server is told to clear them", async () => {
  const steps = [];
  globalThis.fetch = async (_url, init) => {
    const { action } = JSON.parse(init.body);
    steps.push(action);
    return new Response(JSON.stringify(action === "revoke" ? { ok: true, submissions: [{ id: "s1" }] } : { ok: true }));
  };
  assert.equal(await revokeShareLink("t", "k", (subs) => steps.push(subs.map((x) => x.id).join())), true);
  assert.deepEqual(steps, ["revoke", "s1", "clear"]);
});

test("the link is still off when clearing fails: the answers go later, with the cleanup", async () => {
  globalThis.fetch = async (_url, init) => {
    if (JSON.parse(init.body).action === "clear") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify({ ok: true, submissions: [] }));
  };
  assert.equal(await revokeShareLink("t", "k", () => {}), true);
});

test("closeShareLinks revokes and clears active links, clears revoked ones, and skips missing ones", async () => {
  const calls = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(`${body.action}:${body.token}`);
    return new Response(JSON.stringify({ ok: true, submissions: [] }));
  };
  const res = await closeShareLinks([
    {},
    { share: { token: "gone", ownerKey: "k0", inactiveReason: "missing" } },
    { share: { token: "active", ownerKey: "k1" } },
    { share: { token: "expired", ownerKey: "k2", inactiveReason: "expired" } },
    { share: { token: "off", ownerKey: "k3", revoked: true, inactiveReason: "revoked" } },
  ]);
  assert.deepEqual(res, { failed: 0, closed: 2 });
  assert.equal(calls.includes("revoke:active"), true);
  assert.equal(calls.includes("clear:active"), true);
  assert.equal(calls.includes("revoke:expired"), true);
  assert.equal(calls.includes("clear:expired"), true);
  assert.equal(calls.includes("clear:off"), true);
  assert.equal(calls.includes("revoke:off"), false);
  assert.equal(calls.some((c) => c.endsWith(":gone")), false);
});

test("closeShareLinks reports links that could not be reached", async () => {
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.token === "fail") throw new TypeError("Failed to fetch");
    return new Response(JSON.stringify({ ok: true, submissions: [] }));
  };
  const res = await closeShareLinks([
    { share: { token: "ok", ownerKey: "k1" } },
    { share: { token: "fail", ownerKey: "k2" } },
  ]);
  assert.deepEqual(res, { failed: 1, closed: 1 });
});

import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { analyse } from "@/lib/engine";
import { runAiCheck } from "./client.ts";
import { DEFAULT_AI_PREFS } from "./prefs.ts";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

const realFetch = globalThis.fetch;
const realTimeout = AbortSignal.timeout;
afterEach(() => {
  globalThis.fetch = realFetch;
  AbortSignal.timeout = realTimeout;
  saved.clear();
});

const analysis = analyse("We need a website with Home, About and Contact pages. Budget is 50000 INR. Need it soon.", {
  now: new Date("2026-12-01T00:00:00Z"),
});

test("own-key mode tries again immediately after a 401 when the key is fixed", async () => {
  const seenKeys = [];
  globalThis.fetch = async (_url, init) => {
    const key = init.headers.Authorization;
    seenKeys.push(key);
    if (key === "Bearer bad") return new Response("unauthorized", { status: 401 });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ nodes: [] }) } }] }), { status: 200 });
  };

  const basePrefs = { ...DEFAULT_AI_PREFS, mode: "own", own: { provider: "groq", key: "bad", model: "openai/gpt-oss-20b", baseUrl: "", saved: {} } };
  const first = await runAiCheck(analysis, { ref: new Date("2026-12-01T00:00:00Z") }, basePrefs, false);
  assert.notEqual(first.result.status, "ok");

  const fixedPrefs = { ...basePrefs, own: { ...basePrefs.own, key: "good" } };
  const second = await runAiCheck(analysis, { ref: new Date("2026-12-01T00:00:00Z") }, fixedPrefs, false);
  assert.equal(second.result.status, "ok");
  assert.deepEqual(seenKeys, ["Bearer bad", "Bearer good"]);
});

test("local mode uses a 60s fetch timeout while own-key mode uses 20s", async () => {
  const timeouts = [];
  AbortSignal.timeout = (ms) => {
    timeouts.push(ms);
    return new AbortController().signal;
  };
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ nodes: [] }) } }] }), { status: 200 });

  const localPrefs = { ...DEFAULT_AI_PREFS, mode: "local" };
  await runAiCheck(analysis, { ref: new Date("2026-12-01T00:00:00Z") }, localPrefs, false);
  saved.clear();

  const ownPrefs = { ...DEFAULT_AI_PREFS, mode: "own", own: { provider: "groq", key: "k", model: "openai/gpt-oss-20b", baseUrl: "", saved: {} } };
  await runAiCheck(analysis, { ref: new Date("2026-12-01T00:00:00Z") }, ownPrefs, false);

  assert.deepEqual(timeouts, [60_000, 20_000]);
});

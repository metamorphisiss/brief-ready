import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { readReply } from "@/lib/ai/negotiate";
import { DEFAULT_AI_PREFS } from "@/lib/ai/prefs";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("your own key works as soon as you fix it", async () => {
  const answer = { price_quote: "thoda kam karo", can_drop: [], extras: [], suggestion: "cut", why: "" };
  globalThis.fetch = async (_url, init) =>
    init.headers.Authorization === "Bearer good"
      ? new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }), { status: 200 })
      : new Response("unauthorized", { status: 401 });
  const prefs = (key) => ({ ...DEFAULT_AI_PREFS, mode: "own", own: { provider: "groq", key, model: "openai/gpt-oss-20b", baseUrl: "", saved: {} } });
  assert.equal((await readReply("thoda kam karo", [], [], prefs("bad"))).ok, false);
  assert.equal((await readReply("thoda kam karo", [], [], prefs("good"))).ok, true);
});

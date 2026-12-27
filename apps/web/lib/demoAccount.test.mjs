import assert from "node:assert/strict";
import { test } from "node:test";
import { aiCapFor, demoAccount, isDemoAccount } from "@/lib/demoAccount";

const env = { DEMO_EMAIL: "demo@example.com", DEMO_PASSWORD: "x" };

test("the demo login shows only when both parts are set", () => {
  assert.equal(demoAccount({ DEMO_EMAIL: "demo@example.com" }), null);
  assert.deepEqual(demoAccount(env), { email: "demo@example.com", password: "x" });
});

test("only the demo account is treated as shared", () => {
  assert.equal(isDemoAccount("Demo@example.com", env), true);
  assert.equal(isDemoAccount("me@example.com", env), false);
  assert.equal(isDemoAccount(undefined, {}), false);
  assert.equal(aiCapFor("demo@example.com", 30, env), 300);
  assert.equal(aiCapFor("me@example.com", 30, env), 30);
});

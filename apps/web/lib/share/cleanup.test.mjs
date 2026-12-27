import assert from "node:assert/strict";
import { test } from "node:test";
import { isExpired, purgeExpiredFromMap, wipeShareContent } from "./cleanup.ts";

const makeShare = (expiresAt, overrides = {}) => ({
  token: "tok",
  expiresAt,
  revoked: false,
  fromName: "Rohan",
  questions: [{ id: "q1", text: "Budget?" }],
  submissions: [{ id: "s1", at: "2026-01-01T00:00:00.000Z", answers: [{ questionId: "q1", text: "50k" }] }],
  ...overrides,
});

test("isExpired treats past and invalid timestamps as expired", () => {
  const now = Date.parse("2026-06-15T12:00:00.000Z");
  assert.equal(isExpired("2026-06-15T11:59:59.999Z", now), true);
  assert.equal(isExpired("not-a-date", now), true);
  assert.equal(isExpired("2026-06-15T12:00:00.000Z", now), false);
  assert.equal(isExpired("2026-06-16T00:00:00.000Z", now), false);
});

test("wipeShareContent clears name, questions, and answers while keeping revoked true", () => {
  const share = makeShare("2026-06-20T00:00:00.000Z");
  wipeShareContent(share);
  assert.equal(share.revoked, true);
  assert.equal(share.fromName, "");
  assert.deepEqual(share.questions, []);
  assert.deepEqual(share.submissions, []);
});

test("purgeExpiredFromMap removes only expired entries", () => {
  const now = Date.parse("2026-06-15T12:00:00.000Z");
  const shares = new Map([
    ["old", makeShare("2026-06-10T00:00:00.000Z")],
    ["live", makeShare("2026-06-20T00:00:00.000Z")],
    ["edge", makeShare("2026-06-15T12:00:00.000Z")],
    ["bad", makeShare("invalid")],
  ]);
  const removed = purgeExpiredFromMap(shares, now);
  assert.equal(removed, 2);
  assert.deepEqual([...shares.keys()], ["live", "edge"]);
});

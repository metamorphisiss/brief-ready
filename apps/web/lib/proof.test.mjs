import assert from "node:assert/strict";
import { test } from "node:test";
import { analyseMany, DEMO_FIRST_PASTE, DEMO_REPLY_PASTE, DEMO_ROLES } from "@/lib/engine";
import { proofOf, summaryOf } from "@/lib/proof";

const read = (...texts) => analyseMany(texts.map((text) => ({ text, sourceType: "whatsapp" })), { now: new Date(Date.UTC(2025, 11, 13)), roles: { ...DEMO_ROLES } }).evaluation.byId;
const first = read(DEMO_FIRST_PASTE);
const replied = read(DEMO_FIRST_PASTE, DEMO_REPLY_PASTE);
const plain = (text) => analyseMany([{ text }]).evaluation.byId;

test("an unclear point leads with the client's own words", () => {
  assert.deepEqual(summaryOf([first["deadline.date"]]), { headline: "We need it ASAP", isQuote: true, status: "unclear" });
});

test("a settled point leads with the answer and keeps the words as proof", () => {
  const s = summaryOf([replied["deadline.date"]]);
  assert.equal(s.headline, "15 Jan 2026");
  assert.equal(s.isQuote, false);
  assert.equal(s.status, "confirmed");
  assert.match(s.proof, /15 Jan/);
});

test("a point nobody mentioned says so and shows no quote", () => {
  assert.deepEqual(summaryOf([plain("We need a website.")["deadline.date"]]), { headline: "Not mentioned", isQuote: false, status: "missing" });
});

test("a counted card shows how many are settled, with the first words found", () => {
  const nodes = [first["hosting.hosting"], first["hosting.domain"]];
  assert.deepEqual(summaryOf(nodes, true), { headline: "0 of 2", isQuote: false });
  const said = plain("We already have a domain, mysite.in");
  const s = summaryOf([said["hosting.hosting"], said["hosting.domain"]], true);
  assert.match(s.proof, /domain/);
});

test("a list point shows one quote and how many more there are", () => {
  const n = plain("People should be able to book a table. We also want a gallery on the site.")["features.core"];
  assert.deepEqual(proofOf(n), { quote: "People should be able to book a table.", more: 1 });
});

test("a point with no words behind it has no proof", () => {
  assert.equal(proofOf(plain("We need a website.")["features.core"]), null);
});

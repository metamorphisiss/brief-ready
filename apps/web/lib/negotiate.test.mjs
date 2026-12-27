import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { DEFAULT_QUOTE_SETTINGS, defaultPlan, fillGaps, replyProblem } from "@/lib/engine";
import { earningsFor } from "@/lib/earnings";
import { buildPack } from "@/lib/handover/pack";
import { lockQuote } from "@/lib/money";
import { cutNames, cutOffer, discountOffer, firstCalmDay, replySince } from "@/lib/negotiate";
import { readyReply } from "@/lib/negotiateMessage";
import { acceptQuote, addPaste, createProject, deleteEverything, offerPrice, readProjects, reviseQuote, sendQuote, undoOffer } from "@/lib/projects";
import { tasksFor } from "@/lib/todo";
import { analyseProject } from "@/lib/useAnalysis";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

const NOW = new Date("2026-12-27T10:00:00");
let id;
const project = () => readProjects().find((p) => p.id === id);
const analysis = () => analyseProject(project()).analysis;
const locked = () => project().quote.locked;

beforeEach(() => {
  deleteEverything();
  id = createProject({ name: "Bakery", clientName: "Rohan", contact: "", projectType: "informational", roles: {}, paste: { text: "We need 5 pages with a contact form and a blog. The deadline is 20 January 2027." } }).id;
  sendQuote(id, lockQuote(project(), analysis(), DEFAULT_QUOTE_SETTINGS, NOW));
});

test("a new price replaces the old one everywhere, and the old one can come back", () => {
  const before = structuredClone(locked());
  offerPrice(id, discountOffer(locked(), before.quote.total - 1000));
  assert.equal(earningsFor(readProjects(), DEFAULT_QUOTE_SETTINGS, NOW).waitingOnReplies, before.quote.total - 1000);
  undoOffer(id);
  assert.deepEqual(locked(), before);
  assert.deepEqual(project().quote.offers, []);
});

test("accepting records the negotiated price, and the payments add up to it", () => {
  const price = locked().quote.total - 1234;
  offerPrice(id, discountOffer(locked(), price));
  acceptQuote(id, lockQuote(project(), analysis(), DEFAULT_QUOTE_SETTINGS, NOW), defaultPlan(price, 50));
  assert.equal(project().quote.acceptedTotal, price);
  assert.equal(project().plan.reduce((t, m) => t + m.amount, 0), price);
  offerPrice(id, discountOffer(locked(), 1));
  undoOffer(id);
  assert.equal(project().quote.locked.quote.total, price, "an accepted price cannot be changed");
});

test("work that was cut is not on the to-do list or the handover page", () => {
  assert.ok(tasksFor(project(), analysis(), 2).some((t) => t.id === "feature:info.blog"));
  offerPrice(id, cutOffer(locked(), { "info.blog": 1, pages: 2 }));
  assert.deepEqual(locked().cut.map((c) => c.id), ["pages", "info.blog"]);
  acceptQuote(id, locked(), []);
  const tasks = tasksFor(project(), analysis(), 2);
  assert.equal(tasks.some((t) => t.id === "feature:info.blog"), false);
  assert.deepEqual(tasks.filter((t) => t.id.startsWith("page")).map((t) => t.text), ["Build the 3 pages you agreed"]);
  const { lines } = buildPack(project(), analysis(), { today: "2026-12-27" }).agreed;
  assert.equal(lines.some((l) => /blog/i.test(l.label)), false);
  assert.ok(lines.some((l) => l.text === "3 pages in the price"));
});

test("cutting twice keeps both cuts, and revising starts clean", () => {
  offerPrice(id, cutOffer(locked(), { "info.blog": 1 }));
  offerPrice(id, cutOffer(locked(), { pages: 1 }));
  assert.deepEqual(locked().cut.map((c) => c.id), ["info.blog", "pages"]);
  reviseQuote(id);
  assert.equal(lockQuote(project(), analysis(), DEFAULT_QUOTE_SETTINGS, NOW).cut, undefined);
});

test("only what the client wrote after the quote counts as their reply", () => {
  assert.equal(replySince(project()), "");
  addPaste(id, { text: "bhai thoda kam karo na" });
  assert.equal(replySince(project()), "bhai thoda kam karo na");
});

test("the first day without a rush fee", () => {
  assert.equal(firstCalmDay(7, NOW), "2027-01-03");
});

test("cuts are named without digits", () => {
  assert.deepEqual(cutNames(locked(), { pages: 2 }, "english"), ["two pages"]);
  assert.doesNotMatch(cutNames(locked(), { pages: 4, "info.blog": 1, extras: 1 }, "hinglish").join(), /\d/);
});

test("every ready-made reply passes the checks the AI's must pass, with no gap left open", () => {
  const values = { CLIENT: "Rohan", OLD_PRICE: "₹19,500", NEW_PRICE: "₹16,700", NEW_DATE: "3 January 2027", MY_NAME: "Priya" };
  for (const language of ["english", "hinglish"]) for (const tone of ["friendly", "neutral", "formal"]) for (const channel of ["whatsapp", "email", "slack"])
    for (const [approach, removed, date] of [["cut", ["Blog", "two pages"], false], ["cut", [], true], ["cut", ["Blog"], true], ["discount", [], false], ["hold", [], false]])
      for (const client of [true, false]) {
        const gaps = ["OLD_PRICE", ...(client ? ["CLIENT"] : []), ...(approach === "hold" ? [] : ["NEW_PRICE"]), ...(date ? ["NEW_DATE"] : []), ...(channel === "email" ? ["MY_NAME"] : [])];
        const text = readyReply({ approach, removed, extras: ["Gallery"], gaps, tone, language, channel });
        assert.equal(replyProblem(text, approach, gaps), null, text);
        assert.doesNotMatch(fillGaps(text, values), /[[\]]|undefined/);
      }
});

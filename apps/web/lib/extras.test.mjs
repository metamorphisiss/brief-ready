import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { eventsFor } from "@/lib/agenda";
import { earningsFor } from "@/lib/earnings";
import { DEFAULT_QUOTE_SETTINGS as S, defaultPlan, extraReplyProblem, fillGaps, priceMilestones } from "@/lib/engine";
import { readyExtraReply } from "@/lib/extraMessage";
import { agreedExtras, dealOf, deliveryDate, extraName, freeExtras, noticed, readingAtAcceptance } from "@/lib/extras";
import { buildPack } from "@/lib/handover/pack";
import { lockQuote } from "@/lib/money";
import { cutOffer } from "@/lib/negotiate";
import { acceptQuote, addPaste, agreeExtra, createProject, declineExtra, deleteEverything, offerPrice, readProjects, saveExtras, sendQuote, setPlan, undoExtra } from "@/lib/projects";
import { tasksFor } from "@/lib/todo";
import { analyseProject } from "@/lib/useAnalysis";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

const NOW = new Date("2026-12-27T10:00:00");
const TODAY = "2026-12-27";
const later = () => new Promise((r) => setTimeout(r, 5));
let id;
const project = () => readProjects().find((p) => p.id === id);
const analysis = () => analyseProject(project()).analysis;
const extra = (label) => project().extras.find((x) => x.label === label);
const hints = () => noticed(project(), analysis(), readingAtAcceptance(project()), S);
const deal = () => dealOf(project(), readingAtAcceptance(project()), S);
const blog = { label: "Blog or news", priceId: "info.blog", qty: 1, amount: 2800, status: "asked" };
const agree = (label) => agreeExtra(id, extra(label).id, TODAY, deliveryDate(project(), analysis()));

beforeEach(async () => {
  deleteEverything();
  id = createProject({ name: "Bakery", clientName: "Rohan", contact: "", projectType: "informational", roles: {}, paste: { text: "We need 5 pages with a contact form. The deadline is 20 January 2027." } }).id;
  await later();
  sendQuote(id, lockQuote(project(), analysis(), S, NOW));
  const total = project().quote.locked.quote.total;
  acceptQuote(id, lockQuote(project(), analysis(), S, NOW), defaultPlan(total, 50, "2027-01-20", TODAY));
  await later();
});

test("new work after the deal is noticed, and the deal itself is not", async () => {
  assert.deepEqual(hints(), []);
  addPaste(id, { text: "Looks good! The contact form is nice.", sourceType: "plain" }, {});
  assert.deepEqual(hints(), []);
  addPaste(id, { text: "Please also add a blog.", sourceType: "plain" }, {});
  assert.deepEqual(hints().map((x) => [x.priceId, x.verdict]), [["info.blog", "new"]]);
  await later();
  saveExtras(id, [], new Date().toISOString());
  assert.deepEqual(hints(), []);
});

test("what was cut to lower the price is not part of the deal", () => {
  deleteEverything();
  id = createProject({ name: "Bakery", clientName: "Rohan", contact: "", projectType: "informational", roles: {}, paste: { text: "We need 5 pages with a contact form and a blog." } }).id;
  sendQuote(id, lockQuote(project(), analysis(), S, NOW));
  offerPrice(id, cutOffer(project().quote.locked, { "info.blog": 1 }));
  acceptQuote(id, lockQuote(project(), analysis(), S, NOW), []);
  assert.ok(!deal().items.some((x) => x.id === "info.blog"));
  assert.ok(deal().leftOut.some((x) => x.id === "info.blog"));
});

test("a yes adds one payment and moves the date; money already paid stays put", () => {
  setPlan(id, project().plan.map((m, i) => (i === 0 ? { ...m, status: "paid", paidAt: TODAY } : m)));
  const before = project();
  saveExtras(id, [{ ...blog, days: 4 }], new Date().toISOString());
  assert.deepEqual(project().plan, before.plan); // nothing changes until they say yes
  assert.equal(agreedExtras(project()), 0);

  agree("Blog or news");
  const p = project();
  assert.deepEqual(p.plan.slice(0, 2).map((m) => m.amount), before.plan.map((m) => m.amount));
  assert.equal(p.plan[2].amount, 2800);
  assert.equal(p.plan[1].due, "2027-01-24");
  assert.equal(deliveryDate(p, analysis()), "2027-01-24");
  assert.equal(eventsFor(p, analysis(), NOW).find((e) => e.kind === "submit").date, "2027-01-24");
  assert.equal(earningsFor(readProjects(), S, NOW).rows[0].total, p.quote.acceptedTotal + 2800);
  assert.equal(buildPack(p, analysis(), { today: TODAY }).agreed.price, p.quote.acceptedTotal + 2800);
  // editing another row later leaves the extra alone
  assert.equal(priceMilestones(p.quote.acceptedTotal, p.plan)[2].amount, 2800);

  agree("Blog or news"); // a second click does nothing
  assert.equal(project().plan.length, 3);
  undoExtra(id, extra("Blog or news").id);
  assert.deepEqual(project().plan, before.plan);
  assert.equal(deliveryDate(project(), analysis()), "2027-01-20");
});

test("when a later extra moves delivery, unpaid extras due then move too", () => {
  saveExtras(id, [{ label: "Logo", amount: 1500, qty: 1, status: "asked" }, { ...blog, days: 3 }], new Date().toISOString());
  agree("Logo");
  agree("Blog or news");
  assert.deepEqual(project().plan.map((m) => m.due), [TODAY, "2027-01-23", "2027-01-23", "2027-01-23"]);
  undoExtra(id, extra("Blog or news").id);
  assert.deepEqual(project().plan.map((m) => m.due), [TODAY, "2027-01-20", "2027-01-20"]);
});

test("a paid extra cannot be undone", () => {
  saveExtras(id, [blog], new Date().toISOString());
  agree("Blog or news");
  setPlan(id, project().plan.map((m) => (m.fixed ? { ...m, status: "paid" } : m)));
  undoExtra(id, extra("Blog or news").id);
  assert.equal(extra("Blog or news").status, "agreed");
});

test("free work is counted, listed for the client, and never billed", () => {
  const plan = project().plan;
  saveExtras(id, [{ ...blog, status: "free" }, { label: "Logo", amount: 1500, qty: 1, status: "free" }], new Date().toISOString());
  assert.equal(freeExtras(project()), 4300);
  assert.equal(agreedExtras(project()), 0);
  assert.deepEqual(project().plan, plan);
  assert.ok(buildPack(project(), analysis(), { today: TODAY }).agreed.lines.some((l) => l.text === "Logo, at no extra charge"));
});

test("a refused extra is not work to do, and not on the handover page", () => {
  addPaste(id, { text: "Please also add a blog.", sourceType: "plain" }, {});
  saveExtras(id, [blog], new Date().toISOString());
  declineExtra(id, extra("Blog or news").id);
  const has = (xs) => xs.some((x) => /blog/i.test(JSON.stringify(x)));
  assert.equal(has(tasksFor(project(), analysis(), 2)), false);
  assert.equal(has(buildPack(project(), analysis(), { today: TODAY }).agreed.lines), false);
  undoExtra(id, extra("Blog or news").id);
  agree("Blog or news");
  assert.equal(tasksFor(project(), analysis(), 2).filter((t) => /blog/i.test(JSON.stringify(t))).length, 1);
});

test("an extra round is added to the ones agreed", () => {
  const rounds = () => tasksFor(project(), analysis(), 2).filter((t) => t.id.startsWith("round:")).length;
  const before = rounds();
  saveExtras(id, [{ label: "1 extra round of changes", priceId: "round", qty: 1, amount: 1500, status: "asked" }], new Date().toISOString());
  assert.equal(rounds(), before);
  agree("1 extra round of changes");
  assert.equal(rounds(), before + 1);
  assert.equal(deal().rounds, before + 1);
});

test("every ready-made reply passes the rules the AI has to pass", () => {
  const sets = [
    [{ charge: ["Blog"] }, ["EXTRA_PRICE"]], [{ charge: ["two extra pages"] }, ["EXTRA_PRICE", "NEW_DATE"]], [{ time: ["Gallery"] }, ["EXTRA_DAYS"]],
    [{ free: ["Logo", "Blog"] }, ["FREE_TOTAL"]], [{ included: ["Contact form"] }, []], [{ charge: ["Blog"], free: ["Logo"], included: ["Forms"], time: ["Map"] }, ["EXTRA_PRICE", "NEW_DATE", "FREE_TOTAL"]],
  ];
  for (const [lists, need] of sets) for (const tone of ["friendly", "neutral", "formal"]) for (const language of ["english", "hinglish"]) for (const channel of ["whatsapp", "email", "slack"]) {
    const gaps = ["CLIENT", ...need, ...(channel === "email" ? ["MY_NAME"] : [])];
    const text = readyExtraReply({ charge: [], time: [], free: [], included: [], ...lists, gaps, tone, language, channel });
    assert.equal(extraReplyProblem(text, gaps), null, text);
    assert.ok(!/\[/.test(fillGaps(text, Object.fromEntries(gaps.map((g) => [g, "x"])))), text);
  }
  assert.equal(extraName({ label: "x", priceId: "page", qty: 2 }, "hinglish"), "do extra pages");
});

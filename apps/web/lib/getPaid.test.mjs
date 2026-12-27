import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { DEFAULT_QUOTE_SETTINGS } from "@/lib/engine";
import { stuckProjects } from "@/lib/earnings";
import { lockQuote } from "@/lib/money";
import { isUpiId, paymentReminder, settleMessage } from "@/lib/paymentReminder";
import { acceptQuote, createProject, deleteEverything, markPaid, markReminded, readProjects, setDue, setPlan } from "@/lib/projects";
import { analyseProject } from "@/lib/useAnalysis";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

const NOW = new Date("2026-12-27T10:00:00");
const TERMS = "50% upfront and 50% on delivery.";
let id;
const project = () => readProjects().find((p) => p.id === id);
const plan = () => [
  { id: "dep", label: "Deposit", pct: 50, amount: 1000, status: "planned", due: "2026-12-20" },
  { id: "end", label: "On delivery", pct: 50, amount: 1000, status: "planned" },
];

beforeEach(() => {
  deleteEverything();
  id = createProject({ name: "Bakery website", clientName: "Rohan Mehta", contact: "", projectType: "informational", roles: {}, paste: { text: `We need 5 pages. ${TERMS}` } }).id;
  acceptQuote(id, lockQuote(project(), analyseProject(project()).analysis, DEFAULT_QUOTE_SETTINGS, NOW), plan());
});

test("marking a row paid saves the day, and undo puts the row back", () => {
  const undo = markPaid(id, "dep", "2026-12-27");
  assert.deepEqual([project().plan[0].status, project().plan[0].paidAt, project().stage], ["paid", "2026-12-27", "active"]);
  undo();
  assert.deepEqual(project().plan, plan());
});
test("undoing the last payment gives back the stage it had, not a guess", () => {
  markPaid(id, "dep", "2026-12-27");
  const undo = markPaid(id, "end", "2026-12-27");
  assert.equal(project().stage, "paid");
  undo();
  assert.equal(project().stage, "active");
});
test("undo keeps changes made to other rows in the meantime", () => {
  const undo = markPaid(id, "dep", "2026-12-27");
  setDue(id, "end", "2027-01-20");
  undo();
  assert.equal(project().plan[1].due, "2027-01-20");
});
test("a sent reminder and a new date are saved on the row", () => {
  markReminded(id, "dep", "2026-12-27");
  setDue(id, "end", "2027-01-20");
  assert.deepEqual([project().plan[0].remindedAt, project().plan[1].due], ["2026-12-27", "2027-01-20"]);
});
test("stuck money: only projects still owed something, with the amount", () => {
  assert.deepEqual(stuckProjects(readProjects()).map((s) => [s.project.id, s.amount, s.points.map((n) => n.id)]), [[id, 2000, ["deadline.date", "revisions.rounds", "signoff.approver"]]]);
  setPlan(id, plan().map((m) => ({ ...m, status: "paid" })));
  assert.deepEqual(stuckProjects(readProjects()), []);
});

const base = { clientName: "Rohan Mehta", subjectName: "Bakery website", label: "Deposit", pct: 50, amount: 12500, due: "2026-12-20", today: "2026-12-27", tone: "friendly", channel: "whatsapp" };
const text = (o = {}) => paymentReminder({ ...base, ...o }).text;

test("the reminder says who, what, how much and when", () => {
  for (const part of [/^Hi Rohan!/, /₹12,500/, /Bakery website/, /deposit/i, /20 Dec/]) assert.match(text(), part);
});
test("it gets firmer the later it is, and is different before the due date", () => {
  const all = ["2026-12-30", "2026-12-20", "2026-12-10", "2026-11-01"].map((due) => text({ due }));
  assert.equal(new Set(all.map((t) => t.replace(/\d+ \w{3}/g, ""))).size, 4);
  assert.doesNotMatch(all[0], /was due|late|overdue/);
});
test("a payment with no date never claims to be late", () => {
  assert.doesNotMatch(text({ due: undefined }), /was due|late|overdue|undefined|Invalid/);
});
test("it quotes what was agreed, and says nothing when there is no proof", () => {
  assert.match(text({ acceptedAt: "2026-12-12T09:00:00", agreed: TERMS }), /12 Dec[\s\S]*"50% upfront and 50% on delivery\."/);
  assert.doesNotMatch(text(), /accepted|agreed|you said|"/i);
});
test("it does not quote terms that differ from the payment being asked for", () => {
  assert.doesNotMatch(text({ pct: 40, agreed: TERMS }), /upfront/);
});
test("a UPI ID adds how to pay; a mistyped one is left out", () => {
  assert.match(text({ upiId: "priya@okaxis" }), /priya@okaxis/);
  assert.doesNotMatch(text({ upiId: "priya okaxis" }), /okaxis|UPI/);
  assert.deepEqual(["priya@okaxis", "98765@ybl", "a@b.com", "priya", ""].map(isUpiId), [true, true, false, false, false]);
});
test("email has a subject and a signature", () => {
  const m = paymentReminder({ ...base, channel: "email", tone: "formal", myName: "Priya" });
  assert.match(m.subject, /Bakery website/);
  assert.match(m.text, /^Dear Rohan,[\s\S]*Kind regards,\nPriya$/);
});
test("the settle message asks each open question once", () => {
  const [{ points }] = stuckProjects(readProjects());
  const t = settleMessage({ ...base, points }).text;
  assert.equal((t.match(/^\d\. /gm) ?? []).length, 3);
  assert.match(t, /final approval/);
});
test("a client without a name is not greeted as 'Pasted'", () => {
  assert.match(text({ clientName: "Pasted text" }), /^Hi!/);
});

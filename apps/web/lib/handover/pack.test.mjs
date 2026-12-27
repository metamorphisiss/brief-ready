import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_QUOTE_SETTINGS } from "@/lib/engine";
import { handoverMessage } from "@/lib/handover/message";
import { buildPack, packGaps, packKey, safeLink } from "@/lib/handover/pack";
import { PackSchema } from "@/lib/handover/schema";
import { lockQuote } from "@/lib/money";
import { tasksFor } from "@/lib/todo";
import { analyseProject } from "@/lib/useAnalysis";

const base = {
  id: "p1", name: "Rohan's Bakery", clientName: "Rohan Mehta", contact: "98765 43210", projectType: "informational", stage: "delivered",
  createdAt: "2026-12-01T10:00:00Z", roles: { Rohan: "client", Priya: "me" }, overrides: {},
  pastes: [{ id: "a", at: "2026-12-01T10:00:00Z", text: "[01/12/2026, 10:15:30] Rohan: Pages: Home, Menu, About and Contact. We need it live by 15 Jan 2027. Budget is 45000. SECRETCHAT my shop has a blue door.\n[01/12/2026, 10:16:30] Priya: ok" }],
};
const make = (over = {}) => {
  const p = { ...base, ...over };
  const { analysis } = analyseProject(p);
  return { p, analysis, pack: buildPack(p, analysis, { today: "2026-12-27", myName: "Priya" }) };
};
const plan = [
  { id: "1", label: "Deposit", pct: 50, amount: 10000, status: "paid", paidAt: "2026-12-02", remindedAt: "2026-12-01" },
  { id: "2", label: "On delivery", pct: 50, amount: 10000, status: "invoiced", due: "2027-01-15" },
];
const full = () => {
  const { p, analysis } = make();
  const locked = lockQuote(p, analysis, { ...DEFAULT_QUOTE_SETTINGS, hourlyRate: 98761 }, new Date("2026-12-02T10:00:00"));
  return make({
    plan, quote: { locked, acceptedTotal: 20000, acceptedAt: "2026-12-02T10:00:00" },
    hosting: { domain: { status: "settled", note: "Client owns it, at GoDaddy" }, dns: { status: "asked", note: "PRIVATE chase him" } },
    reminders: [
      { id: "r1", date: "2027-12-01", text: "Hosting renewal", kind: "renewal" },
      { id: "r2", date: "2027-11-01", text: "PRIVATE charge more next time", kind: "renewal" },
      { id: "r3", date: "2027-01-01", text: "PRIVATE call him", kind: "reminder" },
    ],
    drafts: [{ id: "d", topic: "Payment", channel: "whatsapp", text: "PRIVATE draft", at: "2026-12-02T10:00:00Z" }],
    handover: {
      files: [{ id: "f", name: "Logo", url: "https://drive.google.com/x" }, { id: "g", name: "Bad", url: "javascript:alert(1)" }],
      logins: [{ id: "l", what: "Hosting", how: "Sent by WhatsApp", on: "2027-01-12" }],
      upiId: "priya@okbank", link: { token: "TOKEN", ownerKey: "OWNERKEY", expiresAt: "", updatedAt: "", shown: "" },
    },
  });
};

test("shows what was agreed, files, hosting and payments", () => {
  const { pack } = full();
  assert.equal(pack.agreed.price, 20000);
  assert.ok(pack.agreed.lines.some((l) => l.text.includes("Menu")));
  assert.deepEqual(pack.files, [{ name: "Logo", url: "https://drive.google.com/x" }]);
  assert.ok(pack.hosting.rows.some((r) => r.text === "Client owns it, at GoDaddy"));
  assert.deepEqual(pack.hosting.renewals, [{ label: "Domain renewal", date: "2027-11-01" }, { label: "Hosting renewal", date: "2027-12-01" }]);
  assert.deepEqual([pack.payments.paid, pack.payments.left, pack.payments.upiId], [10000, 10000, "priya@okbank"]);
  assert.equal(pack.fromName, "Priya");
});

test("nothing private gets in: contact, notes, rates, risk, keys, drafts", () => {
  const { pack } = full();
  assert.doesNotMatch(JSON.stringify(pack), /PRIVATE|SECRETCHAT|98765|98761|OWNERKEY|TOKEN|risk|hourlyRate|remindedAt|To be confirmed/);
});

test("an early budget is not shown beside the final price", () => {
  assert.equal(full().pack.agreed.lines.some((l) => l.label === "Budget"), false);
});

test("your own wording is used, without its open lines, and a rewritten budget stays private", () => {
  const { pack } = make({ overrides: { look: "Style: calm and green\nLogo: To be confirmed", budget: "PRIVATE he can pay more" } });
  assert.deepEqual(pack.agreed.lines.find((l) => l.label === "Look"), { label: "Look", text: "Style: calm and green" });
  assert.doesNotMatch(JSON.stringify(pack), /PRIVATE|To be confirmed/);
});

test("an older project with nothing filled in never claims a price or a payment", () => {
  const { pack, analysis } = make({ stage: "paid" });
  assert.equal(pack.agreed.price, undefined);
  assert.deepEqual(pack.payments, { rows: [], paid: 0, left: 0, upiId: undefined });
  assert.ok(packGaps(pack, analysis).some((g) => g.includes("no payment plan")));
});

test("a part you leave out is gone, and the UPI ID goes once everything is paid", () => {
  const { p } = full();
  const hidden = make({ ...p, handover: { ...p.handover, hidden: ["payments", "agreed"] } }).pack;
  assert.equal(hidden.payments, null);
  assert.doesNotMatch(JSON.stringify(hidden), /20000|okbank/);
  const paid = make({ ...p, plan: plan.map((m) => ({ ...m, status: "paid" })) }).pack;
  assert.equal(paid.payments.upiId, undefined);
});

test("the page counts as behind after a payment, not because a day passed", () => {
  const { p, analysis, pack } = full();
  assert.equal(packKey(buildPack(p, analysis, { today: "2027-02-01", myName: "Priya" })), packKey(pack));
  assert.notEqual(packKey(make({ ...p, plan: plan.map((m) => ({ ...m, status: "paid" })) }).pack), packKey(pack));
});

test("only safe links", () => {
  assert.equal(safeLink("drive.google.com/a"), "https://drive.google.com/a");
  for (const bad of ["", "javascript:alert(1)", "http://a.com", "https://me:pw@a.com", "https://localhost/x", "not a link", "data:text/html,x"]) assert.equal(safeLink(bad), null, bad);
});

test("the server accepts what is built, even very long text, and drops or refuses the rest", () => {
  const { p, pack } = full();
  assert.ok(PackSchema.safeParse(JSON.parse(JSON.stringify(pack))).success);
  const long = make({ ...p, name: "n".repeat(500), handover: { note: "x".repeat(5000) }, overrides: { look: "y".repeat(9000) } }).pack;
  assert.ok(PackSchema.safeParse(JSON.parse(JSON.stringify(long))).success);
  assert.equal("contact" in PackSchema.parse({ ...pack, contact: "98765" }), false);
  assert.equal(PackSchema.safeParse({ ...pack, files: [{ name: "x", url: "javascript:alert(1)" }] }).success, false);
});

test("warns when a note looks like a password", () => {
  const warned = (how) => { const m = make({ handover: { logins: [{ id: "1", what: "Hosting", how }] } }); return packGaps(m.pack, m.analysis).some((g) => g.includes("password")); };
  assert.equal(warned("password: hunter2"), true);
  assert.equal(warned("In your password manager"), false);
});

test("the to-do ticks itself once the pack is shared", () => {
  const { p, analysis } = full();
  const done = (x) => tasksFor(x, analysis, 2).find((t) => t.id === "handover").done;
  assert.equal(done(p), true);
  assert.equal(done({ ...p, handover: { ...p.handover, link: undefined } }), false);
});

test("the message has the link, and money only when some is due", () => {
  const i = { clientName: "Rohan Mehta", subjectName: "Bakery", tone: "friendly", channel: "whatsapp", url: "https://x.in/h/abc" };
  assert.match(handoverMessage({ ...i, left: 10000 }).text, /https:\/\/x\.in\/h\/abc[\s\S]*₹10,000/);
  assert.doesNotMatch(handoverMessage({ ...i, left: 0 }).text, /₹/);
});

test("what the Hosting tab and the payment plan settle is not listed as never settled", () => {
  const { pack, analysis } = full();
  const line = packGaps(pack, analysis).find((g) => g.startsWith("Never settled")) ?? "";
  assert.doesNotMatch(line, /Domain name|Payment terms|Rounds of changes|Budget/);
  assert.match(line, /Look and feel/);
});

test("the client's own words are in quote marks", () => {
  assert.match(full().pack.agreed.lines.find((l) => l.text.includes("Menu")).text, /^“.*”$/);
});

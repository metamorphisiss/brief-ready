import assert from "node:assert/strict";
import { test } from "node:test";
import { analyse } from "@/lib/engine";
import { pickNextAction } from "./nextAction.ts";

const NOW = new Date("2026-12-20T00:00:00Z");

const baseProject = (overrides = {}) => ({
  id: "p1",
  name: "Bakery site",
  clientName: "Rohan",
  contact: "",
  projectType: "informational",
  stage: "quote",
  createdAt: NOW.toISOString(),
  roles: {},
  pastes: [{ id: "m1", at: NOW.toISOString(), text: "Need a bakery website." }],
  overrides: {},
  ...overrides,
});

test("prioritizes overdue payments above everything else", () => {
  const analysis = analyse("Need a bakery website.", { now: NOW, projectType: "informational" });
  const project = baseProject({
    stage: "active",
    plan: [{ id: "r1", label: "Deposit", pct: 50, amount: 25000, due: "2026-12-10", status: "invoiced" }],
  });
  const next = pickNextAction(project, analysis, { today: "2026-12-20", quoteTotal: 50000, handoverNeedsAction: true });
  assert.equal(next.target, "quote");
  assert.match(next.title, /Rohan/);
  assert.match(next.title, /25,000/);
});

test("suggests asking the client about blocking payment terms when open", () => {
  const analysis = analyse("Need a bakery website with Home and Menu pages.", { now: NOW, projectType: "informational" });
  const next = pickNextAction(baseProject(), analysis, { today: "2026-12-20", quoteTotal: 30000, handoverNeedsAction: false });
  assert.equal(next.target, "messages");
  assert.equal(next.topic, "Payment");
  assert.match(next.title, /^Ask Rohan about /);
});

test("surfaces handover pack when delivered and no overdue payments", () => {
  const analysis = analyse("Need a bakery website.", { now: NOW, projectType: "informational" });
  const next = pickNextAction(baseProject({ stage: "delivered" }), analysis, {
    today: "2026-12-20",
    quoteTotal: 30000,
    handoverNeedsAction: true,
  });
  assert.equal(next.target, "delivery");
  assert.match(next.title, /handover pack/i);
});

test("uses neutral fallback when clientName is blank", () => {
  const analysis = analyse("Need a bakery website.", { now: NOW, projectType: "informational" });
  const next = pickNextAction(baseProject({ clientName: "" }), analysis, {
    today: "2026-12-20",
    quoteTotal: 30000,
    handoverNeedsAction: false,
  });
  assert.match(next.title, /the client/);
});

test("does not talk about locking a quote that is already accepted", () => {
  // everything settled except the one point under test
  const analysis = analyse("Need a bakery website.", { now: NOW, projectType: "informational" });
  for (const n of analysis.evaluation.nodes) if (n.id !== "look.style") n.state = "confirmed";
  const detail = (quote) => pickNextAction(baseProject({ quote }), analysis, { today: "2026-12-20", quoteTotal: 30000, handoverNeedsAction: false }).detail;
  assert.match(detail(undefined), /before locking the quote/);
  assert.match(detail({ acceptedTotal: 30000 }), /quote is accepted/);
});

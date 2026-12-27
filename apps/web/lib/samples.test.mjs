import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { rowFor } from "@/lib/agenda";
import { earningsFor } from "@/lib/earnings";
import { DEFAULT_QUOTE_SETTINGS } from "@/lib/engine";
import { createProject, deleteEverything, deleteProject, readProjects, setStage } from "@/lib/projects";
import { refreshSamples, sampleProjects } from "@/lib/samples";
import { analyseProject } from "@/lib/useAnalysis";

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v), removeItem: (k) => void saved.delete(k) };

const NOW = new Date("2026-12-27T10:00:00");
const NEXT = new Date("2026-12-28T10:00:00");
const get = (id) => readProjects().find((p) => p.id === id);
beforeEach(() => deleteEverything());

// month ends, a leap day and a new year: the dates the clients write must still be read
for (const now of [NOW, new Date("2027-01-01T00:30:00"), new Date("2028-02-29T23:30:00"), new Date("2027-07-15T12:00:00")]) {
  test(`one sample per stage, each showing what it is there for (${now.toDateString()})`, () => {
    const [bakery, portfolio, bistro, shop] = sampleProjects(now).map((p) => rowFor(p, analyseProject(p).analysis, now));
    const rows = [bakery, portfolio, bistro, shop];
    assert.deepEqual(rows.map((r) => r.project.stage), ["quote", "active", "delivered", "paid"]);
    const settled = rows.map((r) => r.analysis.evaluation.readiness.settled);
    assert.equal(settled[0], 3);
    assert.ok(bakery.openQuestions > 0);
    assert.equal(settled[3], 8);
    assert.deepEqual(rows.map((r) => r.overdue), [false, false, true, false]);
    assert.ok(portfolio.project.plan.some((m) => m.status === "paid") && portfolio.project.plan.some((m) => m.status !== "paid"));
    assert.equal(portfolio.analysis.evaluation.byId["deadline.date"].state, "confirmed");
    assert.ok(earningsFor(rows.map((r) => r.project), DEFAULT_QUOTE_SETTINGS, now).atRisk > 0);
    assert.ok(rows.every((r) => r.project.sampleDay && !r.project.share && !r.project.handover?.link));
  });
}

test("a deleted sample comes back, and an edit stays until the next day", async () => {
  await refreshSamples(NOW);
  assert.equal(readProjects().length, 4);
  deleteProject("sample-shop");
  setStage("sample-bakery", "active");
  await refreshSamples(NOW);
  assert.deepEqual([get("sample-shop")?.stage, get("sample-bakery").stage], ["paid", "active"]);
  await refreshSamples(NEXT);
  assert.deepEqual([get("sample-bakery").stage, get("sample-bakery").sampleDay, readProjects().length], ["quote", "2026-12-28", 4]);
});
test("a visitor whose day is behind does not undo a newer sample", async () => {
  await refreshSamples(NEXT);
  setStage("sample-bakery", "active");
  await refreshSamples(NOW);
  assert.equal(get("sample-bakery").stage, "active");
});
test("projects visitors made are left alone and are not marked", async () => {
  const mine = createProject({ name: "Mine", clientName: "", contact: "", projectType: "informational", roles: {}, paste: { text: "Need a site." }, demo: true });
  await refreshSamples(NOW);
  assert.deepEqual(get(mine.id), mine);
  assert.equal(mine.sampleDay, undefined);
});
test("nothing is written when the tab has moved to another account", async () => {
  await refreshSamples(NOW, () => true);
  assert.equal(readProjects().length, 0);
});

import { describe, expect, it } from "vitest";
import {
  analyse, analyseMany, answersToPaste, buildHistory, checkAnswers, DEMO_FIRST_PASTE, DEMO_REPLY_PASTE, DEMO_ROLES,
  mergeInsights, shareableQuestions, vagueInsights, wordingOf, MAX_ANSWER_CHARS, MAX_TOTAL_ANSWER_CHARS, CLIENT_LINK_SPEAKER, ME_LINK_SPEAKER,
} from "../src";

const NOW = new Date(Date.UTC(2025, 11, 13));
const opts = { now: NOW, roles: { ...DEMO_ROLES } };
const demo = [{ text: DEMO_FIRST_PASTE, sourceType: "whatsapp" as const }, { text: DEMO_REPLY_PASTE, sourceType: "whatsapp" as const }];

describe("history", () => {
  const h = buildHistory(demo, opts);
  it("makes one version per paste", () => expect(h.versions.map((v) => v.version)).toEqual([1, 2]));
  it("v1 lists what was found as New", () => {
    const v1 = h.entries.filter((e) => e.version === 1);
    expect(v1.length).toBeGreaterThan(0);
    expect(v1.every((e) => e.tag === "new")).toBe(true);
  });
  it("a reply that settles the deadline gives exactly one Changed entry with both quotes", () => {
    const d = h.entries.filter((e) => e.version === 2 && e.nodeId === "deadline.date");
    expect(d).toHaveLength(1);
    expect(d[0].tag).toBe("changed");
    expect(d[0].beforeQuote).toContain("ASAP");
    expect(d[0].afterQuote).toContain("15 Jan");
    expect(d[0].beforeState).toBe("unclear");
    expect(d[0].afterState).toBe("confirmed");
  });
  it("the budget is Changed the same way, and nothing else is reported twice", () => {
    expect(h.entries.filter((e) => e.version === 2 && e.nodeId === "budget.amount")).toHaveLength(1);
    const keys = h.entries.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("version summaries match the entries and track readiness", () => {
    const v2 = h.versions[1];
    expect(v2.counts.changed).toBe(h.entries.filter((e) => e.version === 2 && e.tag === "changed").length);
    expect(v2.settled).toBeGreaterThan(h.versions[0].settled);
  });
  it("a later, different confirmed date is a Conflict, not a silent overwrite", () => {
    const text = (d: string) => `[1${d}/12/2025, 10:15:30] Rohan Mehta: Please be live by ${d === "5" ? "15 Jan 2026" : "30 Jan 2026"}.`;
    const c = buildHistory(
      [{ text: text("5"), sourceType: "whatsapp" }, { text: text("6"), sourceType: "whatsapp" }],
      { now: NOW, roles: { "Rohan Mehta": "client" } },
    );
    const e = c.entries.filter((x) => x.version === 2 && x.nodeId === "deadline.date");
    expect(e).toHaveLength(1);
    expect(e[0].tag).toBe("conflict");
    expect(e[0].beforeValue).not.toBe(e[0].afterValue);
  });
  it("the same date repeated is not a change", () => {
    const t = "[15/12/2025, 10:15:30] Rohan Mehta: Please be live by 15 Jan 2026.";
    const c = buildHistory([{ text: t, sourceType: "whatsapp" }, { text: t.replace("15/12", "16/12"), sourceType: "whatsapp" }], { now: NOW, roles: { "Rohan Mehta": "client" } });
    expect(c.entries.filter((x) => x.version === 2 && x.nodeId === "deadline.date")).toHaveLength(0);
  });
  it("something ruled out after being wanted is Removed", () => {
    const a = "[15/12/2025, 10:15:30] Rohan Mehta: Please add a blog section.";
    const b = "[16/12/2025, 10:15:30] Rohan Mehta: Actually no blog please.";
    const c = buildHistory([{ text: a, sourceType: "whatsapp" }, { text: b, sourceType: "whatsapp" }], { now: NOW, roles: { "Rohan Mehta": "client" } });
    const e = c.entries.find((x) => x.version === 2 && x.nodeId === "info.blog");
    expect(e?.tag === "removed" || e?.tag === "changed").toBe(true);
  });
  it("wordingOf lists the earlier wording of one point in order", () => {
    const w = wordingOf(h, "deadline.date");
    expect(w.map((x) => x.version)).toEqual([1, 2]);
  });
  it("history derived twice is identical (pure)", () => expect(buildHistory(demo, opts)).toEqual(h));
});

describe("vagueness insights", () => {
  const a = analyseMany(demo.slice(0, 1), opts);
  it("ranks the words that are holding points open", () => {
    const rows = vagueInsights(a.evaluation);
    const terms = rows.map((r) => r.term);
    expect(terms).toEqual(expect.arrayContaining(["modern", "asap"]));
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].count).toBeGreaterThanOrEqual(rows[i].count);
  });
  it("each row carries a category, the affected points and a one-click fix", () => {
    const asap = vagueInsights(a.evaluation).find((r) => r.term === "asap")!;
    expect(asap.category).toBe("time");
    expect(asap.nodes.map((n) => n.id)).toContain("deadline.date");
    expect(asap.fix).toMatch(/date/i);
  });
  it("a word the client later cleared up stops counting", () => {
    const after = analyseMany(demo, opts);
    expect(vagueInsights(after.evaluation).map((r) => r.term)).not.toContain("asap");
  });
  it("merges several projects", () => {
    const one = vagueInsights(a.evaluation);
    const merged = mergeInsights([one, one]);
    expect(merged.find((r) => r.term === "modern")!.count).toBe(2 * one.find((r) => r.term === "modern")!.count);
  });
});

describe("share-and-answer", () => {
  const a = analyseMany(demo.slice(0, 1), opts);
  const qs = shareableQuestions(a);
  it("offers each open point once, with the client-facing question", () => {
    expect(qs.length).toBeGreaterThan(3);
    expect(new Set(qs.map((q) => q.nodeId)).size).toBe(qs.length);
    expect(qs.some((q) => q.nodeId === "deadline.date")).toBe(true);
  });
  it("never includes anything but id, point, topic and question text", () => {
    expect(Object.keys(qs[0]).sort()).toEqual(["id", "label", "nodeId", "text", "topic"]);
  });
  const dq = qs.find((q) => q.nodeId === "deadline.date")!;
  const bq = qs.find((q) => q.nodeId === "budget.amount")!;
  it("checks answers: blanks dropped, unknown questions and long text refused", () => {
    expect(checkAnswers(qs, [{ questionId: dq.id, text: "  15 Jan  " }, { questionId: bq.id, text: "   " }])).toEqual({ ok: true, answers: [{ questionId: dq.id, text: "15 Jan" }] });
    expect(checkAnswers(qs, [{ questionId: "zzz", text: "x" }])).toEqual({ ok: false, reason: "unknown_question" });
    expect(checkAnswers(qs, [{ questionId: dq.id, text: "x".repeat(MAX_ANSWER_CHARS + 1) }])).toEqual({ ok: false, reason: "too_long" });
    expect(checkAnswers(qs, [{ questionId: dq.id, text: "x".repeat(MAX_ANSWER_CHARS) }, { questionId: bq.id, text: "y".repeat(MAX_ANSWER_CHARS) }]).ok).toBe(true);
    const overTotal = qs.slice(0, 5).map((q) => ({ questionId: q.id, text: "x".repeat(MAX_ANSWER_CHARS) }));
    expect(checkAnswers(qs, overTotal)).toEqual({ ok: false, reason: "too_long" });
    expect(MAX_TOTAL_ANSWER_CHARS).toBeGreaterThan(MAX_ANSWER_CHARS);
    expect(checkAnswers(qs, [{ questionId: dq.id, text: " " }])).toEqual({ ok: false, reason: "empty" });
  });
  it("two answers on the link update the brief and show in History", () => {
    const at = new Date(Date.UTC(2025, 11, 15, 12, 0, 0));
    const paste = answersToPaste(qs, [{ questionId: dq.id, text: "15 Jan 2026" }, { questionId: bq.id, text: "around 40-50k" }], at);
    expect(paste.split("\n")).toHaveLength(4);
    const pastes = [demo[0], { text: paste, sourceType: "whatsapp" as const }];
    const o = { now: NOW, roles: { ...DEMO_ROLES, [CLIENT_LINK_SPEAKER]: "client" as const, [ME_LINK_SPEAKER]: "me" as const } };
    const after = analyseMany(pastes, o);
    expect(after.evaluation.byId["deadline.date"].state).toBe("confirmed");
    expect(after.evaluation.byId["budget.amount"].state).toBe("confirmed");
    const h = buildHistory(pastes, o);
    expect(h.entries.filter((e) => e.version === 2 && e.tag === "changed").map((e) => e.nodeId)).toEqual(expect.arrayContaining(["deadline.date", "budget.amount"]));
  });
  it("the link answer is stored as the client's words, not mine", () => {
    const paste = answersToPaste(qs, [{ questionId: dq.id, text: "15 Jan 2026" }], NOW);
    const r = analyse(paste, { now: NOW, sourceType: "whatsapp", roles: { [CLIENT_LINK_SPEAKER]: "client", [ME_LINK_SPEAKER]: "me" } });
    expect(r.clean.messages.map((m) => m.role)).toEqual(["me", "client"]);
    // the saved quote is only what the client typed
    expect(r.evaluation.byId["deadline.date"].evidence?.quote).not.toMatch(/Deadline:|You \(link\)/);
  });
});

describe("regression: link answers are read without the app naming the speakers", () => {
  const first = { text: "We need a website for our bakery." };
  const qs = shareableQuestions(analyse(first.text, { now: NOW }));
  const answer = (nodeId: string, text: string) => {
    const q = qs.find((x) => x.nodeId === nodeId)!;
    const paste = { text: answersToPaste(qs, [{ questionId: q.id, text }], NOW), sourceType: "whatsapp" as const };
    // the roles a project saved before this fix has: only the client side is named
    return analyseMany([first, paste], { now: NOW, roles: { [CLIENT_LINK_SPEAKER]: "client" } });
  };
  it("a bare date answers the deadline question", () => {
    const n = answer("deadline.date", "15 January 2026").evaluation.byId["deadline.date"];
    expect([n.state, n.value]).toEqual(["confirmed", "2026-01-15"]);
  });
  it("my own question is never quoted as the client's words", () => {
    const a = answer("pages.list", "Not decided");
    expect(a.evaluation.nodes.filter((n) => n.evidence?.quote.startsWith("Which pages")).map((n) => n.id)).toEqual([]);
  });
});

describe('regression: the budget question is about the budget', () => {
  it('"Budget is flexible" is asked as a budget question, not a time question', () => {
    const a = analyseMany(demo.slice(0, 1), opts);
    const q = shareableQuestions(a).find((x) => x.nodeId === 'budget.amount')!;
    expect(q.text).toMatch(/budget/i);
    expect(q.text).not.toMatch(/slip|week/i);
  });
});

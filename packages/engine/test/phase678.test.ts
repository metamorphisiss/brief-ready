import { describe, expect, it } from "vitest";
import {
  analyseMany, buildBrief, buildQuote, builderPrompt, DEFAULT_QUOTE_SETTINGS, defaultPlan, DEMO_FIRST_PASTE, DEMO_REPLY_PASTE, DEMO_ROLES,
  earnings, findVague, milestoneState, planTotals, priceMilestones, quoteToText, riskLevel, namedPages, analyse, type Milestone,
} from "../src";

const NOW = new Date(Date.UTC(2025, 11, 13));
const demo = analyseMany([{ text: DEMO_FIRST_PASTE, sourceType: "whatsapp" }, { text: DEMO_REPLY_PASTE, sourceType: "whatsapp" }], { now: NOW, roles: { ...DEMO_ROLES } });

describe("quote", () => {
  const s = DEFAULT_QUOTE_SETTINGS;
  it("prices pages and confirmed features, and shows the working", () => {
    const q = buildQuote(demo.evaluation, { settings: s, pages: 4 });
    expect(q.lines[0]).toMatchObject({ id: "pages", amount: 4 * s.pageRate, working: `4 × ${s.pageRate}` });
    expect(q.subtotal).toBe(q.lines.reduce((t, l) => t + l.amount, 0));
    expect(q.total).toBe(q.subtotal);
  });
  it("adds a rush fee only when the deadline is under the threshold", () => {
    const base = buildQuote(demo.evaluation, { settings: s, pages: 4, daysToDeadline: 30 });
    const rush = buildQuote(demo.evaluation, { settings: s, pages: 4, daysToDeadline: 3 });
    expect(base.rush).toBe(0);
    expect(rush.rush).toBe(Math.round(rush.subtotal * s.rushFactor));
    expect(rush.total).toBe(rush.subtotal + rush.rush);
  });
  it("a deadline that has already passed is not a rush", () => {
    expect(buildQuote(demo.evaluation, { settings: s, pages: 4, daysToDeadline: -10 }).rush).toBe(0);
    expect(buildQuote(demo.evaluation, { settings: s, pages: 4, daysToDeadline: 0 }).rush).toBeGreaterThan(0);
  });
  it("charges only the revision rounds beyond the included ones, then tax on top", () => {
    const q = buildQuote(demo.evaluation, { settings: { ...s, taxPct: 18 }, pages: 2, revisionRounds: 4 });
    expect(q.extras).toBe(2 * s.revisionFee);
    expect(q.tax).toBe(Math.round(((q.subtotal + q.extras) * 18) / 100));
    expect(q.total).toBe(q.taxable + q.tax);
  });
  it("does not price what is only unclear: it goes in 'not included'", () => {
    const q = buildQuote(demo.evaluation, { settings: s });
    const priced = new Set(q.lines.map((l) => l.id));
    for (const n of q.notIncluded) expect(priced.has(n.id)).toBe(false);
  });
  it("risk label follows readiness: 7+ low, 5 to 6 medium, 4 or fewer high", () => {
    expect([8, 7, 6, 5, 4, 0].map(riskLevel)).toEqual(["low", "low", "medium", "medium", "high", "high"]);
    expect(buildQuote(demo.evaluation, { settings: s }).risk.settled).toBe(demo.evaluation.readiness.settled);
  });
  it("counts the pages the demo client named", () => expect(namedPages(demo.evaluation)).toBe(4));
  it.each([
    ["We need 5 pages.", 5],
    ["We need five pages.", 5],
    ["A website with 5 pages for our 40 products.", 5],
    ["We sell 40 products and want 5 pages.", 5],
    ["We need 5 pages: Home, Menu and Contact.", 5],
    ["We need 5 pages. Actually we need 7 pages.", 7],
    ["Just a single page site.", 1],
    ["Pages: Home, Menu, About and Contact.", 4],
    ["Pages: Home, Our Cakes, Terms and Conditions, Contact us.", 4],
    ["We need Home, Menu, About and Contact pages.", 4],
    ["We need a home page, a menu page and a contact page.", 3],
    ["I need home, menu and contact.", 3],
    ["We need a home page. We also need a contact page. The home page must be fast.", 2],
    ["We don't need an about page, just a home page.", 1],
    ["Website for my law firm with Home, About, Practice Areas and Contact pages.", 4],
    ["We sell cakes, and we need Home, Menu and Contact pages.", 3],
    ["Contact page with form.", 1],
    ["One page for the menu and one page for contact.", 2],
    ["I like the home page of apple.com", 0],
    // nothing here says how many pages, so nothing is priced
    ["We need a website.", 0],
    ["We need a contact form.", 0],
    ["We need a gallery.", 0],
    ["I need a few pages.", 0],
    ["Something with big and beautiful pages.", 0],
    ["Do we need 5 pages?", 0],
    ["Not sure if we need 5 pages.", 0],
  ])("pages to price in %j: %i", (text, want) => {
    expect(namedPages(analyse(text, { now: new Date(Date.UTC(2026, 0, 3)) }).evaluation)).toBe(want);
  });
  it("puts the client's pages in the quote without being told the number", () => {
    const q = buildQuote(analyse("We need 5 pages.", { now: new Date(Date.UTC(2026, 0, 3)) }).evaluation, { settings: s });
    expect(q.lines[0]).toMatchObject({ id: "pages", label: "5 pages", amount: 5 * s.pageRate });
  });
  it("prints a client-ready text with the total", () => {
    const t = quoteToText(buildQuote(demo.evaluation, { settings: s, pages: 3 }), { projectName: "Bakery site" });
    expect(t).toContain("Quote: Bakery site");
    expect(t).toMatch(/Total: ₹/);
  });
});

describe("payment plan", () => {
  it("splits a deposit and the rest, and the rows always add up to the total", () => {
    const p = defaultPlan(33333, 50, "2026-01-15", "2026-01-01", () => "x");
    expect(p.map((m) => m.pct)).toEqual([50, 50]);
    expect(p.reduce((t, m) => t + m.amount, 0)).toBe(33333);
  });
  it("a 0% or 100% deposit gives one row", () => {
    expect(defaultPlan(1000, 0)).toHaveLength(1);
    expect(defaultPlan(1000, 100)).toHaveLength(1);
  });
  it("a pending row past its date is overdue; a paid one never is", () => {
    const m: Milestone = { id: "a", label: "Deposit", pct: 100, amount: 100, due: "2026-01-01", status: "invoiced" };
    expect(milestoneState(m, "2026-01-02")).toBe("overdue");
    expect(milestoneState(m, "2026-01-01")).toBe("invoiced");
    expect(milestoneState({ ...m, status: "paid" }, "2026-01-02")).toBe("paid");
  });
  it("totals split paid, outstanding and overdue", () => {
    const rows = priceMilestones(1000, [
      { id: "1", label: "a", pct: 50, amount: 0, status: "paid", paidAt: "2026-01-01" },
      { id: "2", label: "b", pct: 50, amount: 0, status: "planned", due: "2026-01-05" },
    ]);
    expect(planTotals(rows, "2026-01-10")).toMatchObject({ total: 1000, paid: 500, outstanding: 500, overdue: 500, balanced: true });
  });
});

describe("earnings", () => {
  const mk = (id: string, stage: "quote" | "active" | "paid", total: number, ms: Milestone[]) => ({ id, name: id, clientName: "C", stage, total, milestones: ms });
  const paid = priceMilestones(1000, [{ id: "p", label: "All", pct: 100, amount: 0, status: "paid", paidAt: "2026-12-02" }]);
  const due = priceMilestones(2000, [{ id: "d", label: "All", pct: 100, amount: 0, status: "invoiced", due: "2026-12-24" }]);
  const late = priceMilestones(500, [{ id: "l", label: "All", pct: 100, amount: 0, status: "invoiced", due: "2026-12-01" }]);
  const e = earnings([mk("a", "paid", 1000, paid), mk("b", "active", 2000, due), mk("c", "active", 500, late), mk("q", "quote", 60000, [])], "2026-12-22");
  it("adds up earned, outstanding, at risk and due this week", () => {
    expect(e).toMatchObject({ earned: 1000, outstanding: 2500, atRisk: 500, dueThisWeek: 2000, waitingOnReplies: 60000 });
  });
  it("has a twelve-month ribbon ending this month with the paid amount in December", () => {
    expect(e.monthly).toHaveLength(12);
    expect(e.monthly[11]).toEqual({ month: "2026-12", amount: 1000 });
    expect(e.monthly[0].month).toBe("2026-01");
  });
  it("lists overdue projects first", () => expect(e.rows[0].id).toBe("c"));
});

describe("Hinglish", () => {
  const t = (s: string) => findVague(s).map((h) => h.term);
  it("catches the words that are not answers", () => {
    expect(t("Bhai ek simple sa website chahiye, thoda modern, jaldi chahiye")).toEqual(["simple sa", "thoda", "modern", "jaldi"]);
    expect(t("kuch pages aur badhiya design")).toEqual(["kuch", "badhiya"]);
  });
  it("answers the Hinglish way and in English", () => {
    const h = findVague("jaldi se jaldi")[0];
    expect(h.term).toBe("jaldi");
    expect(h.fix).toMatch(/kab tak/);
  });
  it("leaves ordinary English alone", () => expect(t("We need a contact form and a menu page.")).toEqual([]));
});

describe("builder prompt", () => {
  const brief = buildBrief(demo, { projectName: "Bakery site" });
  const p = builderPrompt(brief, { readiness: demo.evaluation.readiness });
  it("lists settled decisions and tells the builder to ask about the rest", () => {
    expect(p).toContain("Build this project: ");
    expect(p).toContain("# Decided");
    expect(p).toContain("# Not decided yet (ask me)");
    expect(p).toMatch(/Do not guess/);
  });
  it("never puts an unsettled value in the decided list", () => {
    const decided = p.split("# Not decided yet")[0];
    expect(decided).not.toContain("To be confirmed");
  });
});

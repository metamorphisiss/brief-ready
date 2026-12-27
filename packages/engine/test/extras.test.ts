import { describe, expect, it } from "vitest";
import { analyseMany, checkCompare, DEFAULT_QUOTE_SETTINGS as S, extraReplyProblem, hideForReply, noticeExtras, PAGE, planTotals, priceChoices, priceExtra, priceMilestones, ROUND, settleAsk, type CompareOutput, type Deal, type ExtraAsk, type Milestone } from "../src";

const deal: Deal = { items: [{ id: "pages", label: "5 pages" }, { id: "info.forms", label: "Forms" }, { id: "rounds", label: "2 rounds of changes" }], leftOut: [{ id: "info.blog", label: "Blog or news" }], pages: 5, rounds: 2, roundsDone: 1 };
const ask = (p: Partial<ExtraAsk>): ExtraAsk => ({ what: "x", quote: "", verdict: "new", qty: 1, ...p });
const kinds = priceChoices("informational");

describe("payment rows", () => {
  const plan: Milestone[] = [{ id: "a", label: "Deposit", pct: 50, amount: 8350, status: "paid" }, { id: "b", label: "On delivery", pct: 50, amount: 8350, status: "planned" }];
  const extra: Milestone = { id: "x", label: "Gallery", pct: 0, amount: 3000, status: "planned", fixed: true };
  it("an extra never changes a payment that was already made", () => {
    expect(priceMilestones(16700, [...plan, extra]).map((m) => m.amount)).toEqual([8350, 8350, 3000]);
    expect(priceMilestones(16701, [plan[0], extra, plan[1]]).map((m) => m.amount)).toEqual([8351, 3000, 8350]);
  });
  it("counts towards the money, not the percentages", () => {
    expect(planTotals([...plan, extra], "")).toMatchObject({ total: 19700, paid: 8350, outstanding: 11350, balanced: true });
  });
});

describe("pricing", () => {
  it("uses the accepted rates, with tax", () => {
    expect(priceExtra(S, "informational", PAGE, 2)).toEqual({ amount: 5000, working: "2 × 2500" });
    expect(priceExtra(S, "informational", ROUND)?.amount).toBe(1500);
    expect(priceExtra({ ...S, taxPct: 18 }, "informational", "info.blog")).toEqual({ amount: 3304, working: "4 h × 700, plus 18% tax" });
  });
  it("leaves the price to you when the rates cannot say", () => {
    expect(priceExtra(S, "informational", undefined)).toBeNull();
    expect(priceExtra(S, "informational", "look.logo")).toBeNull();
    expect(kinds.map((k) => k.id)).not.toContain("features.core");
  });
});

describe("comparing numbers", () => {
  it.each([
    ["We need 7 pages now", "new", 2], ["add 2 more pages", "new", 2], ["the 5 pages we discussed", "included", 1],
    ["aur 7 pages chahiye ab", "new", 2], ["aur 2 pages bana do", "new", 2], ["extra 6 pages", "new", 6], ["2 pages aur", "new", 2], ["7 pages now, and tell me more about hosting", "new", 2],
  ] as const)("%s", (quote, verdict, qty) => {
    expect(settleAsk(ask({ priceId: PAGE, quote, verdict: "not_sure" }), deal)).toMatchObject({ verdict, qty });
  });
  it("a round of changes is new only once the agreed ones are used", () => {
    const one = ask({ priceId: ROUND, quote: "one more round of changes please" });
    expect(settleAsk(one, deal).verdict).toBe("not_sure");
    expect(settleAsk(one, { ...deal, roundsDone: 2 }).verdict).toBe("new");
  });
  it("what was cut is new, and more of what is agreed is your call", () => {
    expect(settleAsk(ask({ priceId: "info.blog", verdict: "included" }), deal).verdict).toBe("new");
    expect(settleAsk(ask({ priceId: "info.forms" }), deal)).toMatchObject({ verdict: "not_sure", agreedId: "info.forms" });
  });
});

describe("noticing without AI", () => {
  const base = "We need 5 pages with a contact form.";
  const run = (reply: string) => {
    const now = new Date("2026-12-27T10:00:00");
    const at = (texts: string[]) => analyseMany(texts.map((text) => ({ text })), { now, projectType: "informational" }).evaluation;
    return noticeExtras(at([base]), at([base, reply]), deal, "informational");
  };
  it("sees new features and more pages", () => {
    expect(run("Also need a blog page")).toMatchObject([{ priceId: "info.blog", verdict: "new" }]);
    expect(run("We need 7 pages now")).toMatchObject([{ priceId: PAGE, qty: 2 }]);
  });
  it("stays quiet when nothing was added", () => {
    expect(run("Looks great, thank you!")).toEqual([]);
    expect(run("The contact form looks good")).toEqual([]);
  });
});

describe("checking the AI", () => {
  const text = "bhai ek gallery bhi laga dena, contact form toh hai hi";
  const h = hideForReply(text, []);
  const out = (x: Partial<CompareOutput["asks"][number]>): CompareOutput => ({ asks: [{ what: "Gallery", quote: "ek gallery bhi laga dena", verdict: "new", ...x }] });
  it("drops words the client never wrote", () => {
    expect(checkCompare(text, deal, kinds, out({ quote: "please add a logo" }), h.state)).toEqual([]);
  });
  it("does not accept 'included' without something in the deal", () => {
    expect(checkCompare(text, deal, kinds, out({ verdict: "included", agreed_id: "made.up" }), h.state)[0].verdict).toBe("not_sure");
    expect(checkCompare(text, deal, kinds, out({ quote: "contact form toh hai hi", verdict: "included", agreed_id: "info.forms", kind: "info.forms" }), h.state)[0]).toMatchObject({ verdict: "included", agreedId: "info.forms" });
  });
  it("a change to an agreed page is your call", () => {
    expect(checkCompare(text, deal, kinds, out({ verdict: "included", agreed_id: "pages", kind: "" }), h.state)[0].verdict).toBe("not_sure");
    expect(checkCompare(text, deal, kinds, out({ verdict: "included", agreed_id: "rounds", kind: "" }), h.state)[0].verdict).toBe("not_sure");
  });
  it("ignores a kind it cannot price", () => {
    expect(checkCompare(text, deal, kinds, out({ kind: "free" }), h.state)[0].priceId).toBeUndefined();
  });
  it("a reply must carry every price and date it was given", () => {
    expect(extraReplyProblem("Sure! It is [EXTRA_PRICE] extra. Go ahead?", ["CLIENT", "EXTRA_PRICE"])).toBeNull();
    expect(extraReplyProblem("Sure! It is [EXTRA_PRICE] extra.", ["EXTRA_PRICE", "NEW_DATE"])).not.toBeNull();
    expect(extraReplyProblem("Sure, 500 more.", [])).not.toBeNull();
  });
});

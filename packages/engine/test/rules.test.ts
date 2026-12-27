import { describe, expect, it } from "vitest";
import { findAmounts, findCounts, findDates, findResponsibilities, findVague, isNegated, sentencesOf, clean } from "../src";

// Saturday 3 January 2026 (UTC)
const REF = new Date(Date.UTC(2026, 0, 3));
const iso = (t: string, order: "DMY" | "MDY" = "DMY") => {
  const d = findDates(t, REF, order)[0];
  return d?.kind === "exact" ? d.iso : d?.kind === "vague" ? "vague" : null;
};

describe("dates", () => {
  it.each([
    ["Need it by 15th Jan", "2026-01-15"],
    ["15 January 2026", "2026-01-15"],
    ["Launch on Jan 15th", "2026-01-15"],
    ["by 2 Jan", "2027-01-02"], // already passed this year, so next year
    ["deadline 2026-02-28", "2026-02-28"],
    ["tomorrow", "2026-01-04"],
    ["next Friday", "2026-01-09"],
    ["by Friday", "2026-01-09"],
    ["in two weeks", "2026-01-17"],
    ["in 3 days", "2026-01-06"],
    ["in a month", "2026-02-03"],
    ["end of the month", "2026-01-31"],
    ["end of week", "2026-01-09"],
    ["next month", "2026-02-03"],
    ["within 10 days", "2026-01-13"],
    ["on 15/01/2026", "2026-01-15"],
    ["ASAP", "vague"],
    ["as soon as possible", "vague"],
    ["we need it soon", "vague"],
    ["no rush", "vague"],
  ])("%s → %s", (text, want) => {
    expect(iso(text)).toBe(want);
  });
  it("reads MM/DD when told", () => {
    expect(iso("on 01/15/2026", "MDY")).toBe("2026-01-15");
  });
  it("rejects impossible dates", () => {
    expect(findDates("31 Feb", REF).filter((d) => d.kind === "exact")).toEqual([]);
  });
  it.each([
    [new Date(Date.UTC(2026, 0, 31)), "next month", "2026-02-28"],
    [new Date(Date.UTC(2024, 0, 31)), "next month", "2024-02-29"],
    [new Date(Date.UTC(2026, 2, 31)), "next month", "2026-04-30"],
    [new Date(Date.UTC(2026, 11, 31)), "in 2 months", "2027-02-28"],
    [new Date(Date.UTC(2026, 11, 31)), "in a couple of months", "2027-02-28"],
  ])("clamps month overflow: %o %s → %s", (ref, text, want) => {
    const d = findDates(text, ref, "DMY")[0];
    expect(d?.kind === "exact" ? d.iso : null).toBe(want);
  });
  it("gives offsets that point at the matched text", () => {
    const t = "We need it by 15th Jan please";
    const d = findDates(t, REF)[0];
    expect(t.slice(d.start, d.end)).toBe(d.text);
  });
});

describe("amounts", () => {
  const first = (t: string) => findAmounts(t)[0];
  it.each([
    ["₹50,000", 50000, 50000, "INR"],
    ["Rs. 5,00,000", 500000, 500000, "INR"],
    ["budget is 40-50k", 40000, 50000, "INR"],
    ["₹40k to 50k", 40000, 50000, "INR"],
    ["$500", 500, 500, "USD"],
    ["2 lakh", 200000, 200000, "INR"],
    ["₹1.5 lakh", 150000, 150000, "INR"],
    ["1 crore", 10000000, 10000000, "INR"],
    ["€1.2k", 1200, 1200, "EUR"],
    ["budget is 45000", 45000, 45000, "INR"],
    ["10k", 10000, 10000, "INR"],
    ["40000 rupees", 40000, 40000, "INR"],
  ])("%s", (text, min, max, cur) => {
    const a = first(text);
    expect(a).toBeTruthy();
    expect([a.min, a.max, a.currency]).toEqual([min, max, cur]);
  });
  it("reads qualifiers", () => {
    expect(first("around 30k").qualifier).toBe("around");
    expect(first("up to 80k").qualifier).toBe("up_to");
    expect(first("at least ₹20,000").qualifier).toBe("at_least");
  });
  it("ignores things that are not money", () => {
    expect(findAmounts("a 5 m banner and 2 l bottle")).toEqual([]);
    expect(findAmounts("we need 5 pages")).toEqual([]);
  });
});

describe("counts", () => {
  it.each([
    ["5 pages", 5, "page"],
    ["up to 10 products", 10, "product"],
    ["three pages", 3, "page"],
    ["single page", 1, "page"],
    ["2 revisions", 2, "revision"],
    ["about 40 products", 40, "product"],
  ])("%s", (text, n, unit) => {
    const c = findCounts(text)[0];
    expect([c.n, c.unit]).toEqual([n, unit]);
  });
  it("treats a range as its upper bound, flagged approximate", () => {
    const c = findCounts("2-3 rounds")[0];
    expect([c.n, c.qualifier]).toEqual([3, "around"]);
  });
  it("does not count vague quantities or money", () => {
    expect(findCounts("a few pages")).toEqual([]);
    expect(findCounts("50k budget")).toEqual([]);
  });
});

describe("vague words", () => {
  it.each([
    ["a modern website", "modern", "style"],
    ["we need it ASAP", "asap", "time"],
    ["a few pages", "a few", "quantity"],
    ["something like Airbnb", "like [brand]", "reference"],
    ["something like this", "something like", "reference"],
    ["user friendly and fast", "user-friendly", "quality"],
    ["clean and minimal", "clean", "style"],
  ])("%s", (text, term, category) => {
    const hits = findVague(text);
    expect(hits.some((h) => h.term === term && h.category === category)).toBe(true);
  });
  it("does not match inside other words", () => {
    expect(findVague("cleaning and modernisation")).toEqual([]);
    expect(findVague("some of the pages")).toEqual([]);
  });
  it("offers a quick-fix question for each hit", () => {
    expect(findVague("modern")[0].fix.length).toBeGreaterThan(10);
  });
});

describe("negation", () => {
  const neg = (s: string, term: string) => isNegated(s, s.indexOf(term), s.indexOf(term) + term.length);
  it.each([
    ["no blog", "blog", true],
    ["we don't need a blog", "blog", true],
    ["without payments", "payments", true],
    ["we won't have a store", "store", true],
    ["blog not needed", "blog", true],
    ["a blog is out of scope", "blog", true],
    ["we need a blog", "blog", false],
    ["no problem, we need a blog", "blog", false],
    ["no blog but we want login", "login", false],
    ["we don't have a logo", "logo", false],
    ["no problem we need a blog", "blog", false],
    ["no doubt we need a blog", "blog", false],
    ["why not add a blog", "blog", false],
    ["not only a blog but a shop", "blog", false],
    ["I'm not sure if we need a blog", "blog", false],
    ["we can not launch without online payments", "payments", false],
    ["we can not launch without online payments", "launch", false],
    ["the site won't work without a blog", "blog", false],
    ["we don't want to go live without payments", "payments", false],
    // still a no
    ["we do not want a blog", "blog", true],
    ["I don’t need a blog", "blog", true],
    ["we don't need a blog without comments", "blog", true],
    ["not a blog", "blog", true],
    ["we need a site without a blog", "blog", true],
    ["we do not want a shop, just a site without payments", "payments", true],
    ["no problem, but no blog", "blog", true],
  ])("%s", (s, term, want) => {
    expect(neg(s, term)).toBe(want);
  });
});

describe("sentences and responsibilities", () => {
  it("splits sentences with exact offsets and keeps decimals and abbreviations together", () => {
    const text = "Budget is Rs. 5,000. We need 2.5 lakh? Okay! Done.";
    const m = clean(text).messages;
    const s = sentencesOf(m);
    expect(s.map((x) => x.text)).toEqual(["Budget is Rs. 5,000.", "We need 2.5 lakh?", "Okay!", "Done."]);
    for (const x of s) expect(text.slice(x.start, x.end)).toBe(x.text);
  });
  it("finds who owns what", () => {
    const m = clean("12/01/2026, 10:00 - Rohan: I'll send the logo. You handle the hosting.\n12/01/2026, 10:01 - Priya: I will write the copy", {
      roles: { Rohan: "client", Priya: "me" },
    }).messages;
    const r = findResponsibilities(m).map((x) => [x.who, x.what]);
    expect(r).toContainEqual(["client", "send the logo"]);
    expect(r).toContainEqual(["me", "handle the hosting"]);
    expect(r).toContainEqual(["me", "write the copy"]);
  });
});

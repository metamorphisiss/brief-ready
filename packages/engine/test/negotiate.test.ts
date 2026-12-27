import { describe, expect, it } from "vitest";
import { analyse, applyCuts, applyDiscount, askedPrice, buildQuote, cutChoices, DEFAULT_QUOTE_SETTINGS, fullTotal, looksHinglish, looksLikePushback, lowestPrice, pricesIn, quoteToText, suggestCuts, suggestDiscount, type PricedDeal, type QuoteSettings } from "../src";

const NOW = new Date("2026-12-27T10:00:00");
const ev = analyse("We need 5 pages with a contact form and a blog. The deadline is 20 January 2027.", { now: NOW, projectType: "informational" }).evaluation;
const deal = (s: Partial<QuoteSettings> = {}, rounds = 2, days = 24): PricedDeal => {
  const settings = { ...DEFAULT_QUOTE_SETTINGS, ...s };
  return { settings, rounds, quote: buildQuote(ev, { settings, revisionRounds: rounds, daysToDeadline: days }) };
};
const addsUp = (d: PricedDeal) => {
  const q = d.quote;
  expect(q.subtotal).toBe(q.lines.reduce((t, l) => t + l.amount, 0));
  expect(q.taxable).toBe(q.subtotal + q.rush + q.extras - (q.discount ?? 0));
  expect(q.total).toBe(q.taxable + q.tax);
};

describe("cutting work", () => {
  it("never offers to cut what the site must do", () => {
    expect(cutChoices(deal()).map((c) => c.id)).not.toContain("features.core");
  });
  it("says exactly what each cut saves, tax and rush included", () => {
    const d = deal({ taxPct: 18 }, 4, 3);
    for (const c of cutChoices(d)) {
      const next = applyCuts(d, { [c.id]: 1 });
      addsUp(next);
      expect(d.quote.total - next.quote.total).toBe(c.saves);
    }
    expect(cutChoices(d).map((c) => c.id)).toEqual(expect.arrayContaining(["pages", "extras", "rush"]));
  });
  it("relabels the pages that are left", () => {
    expect(applyCuts(deal(), { pages: 2 }).quote.lines[0]).toMatchObject({ label: "3 pages", working: "3 × 2500", amount: 7500 });
  });
  it("leaves the quote it started from alone", () => {
    const d = deal();
    const before = JSON.stringify(d);
    applyCuts(d, { pages: 2 });
    applyDiscount(d, 10000);
    expect(JSON.stringify(d)).toBe(before);
  });
  it("reaches the client's price with the fewest cuts", () => {
    const d = deal();
    const picks = suggestCuts(d, d.quote.total - 2600)!;
    expect(Object.values(picks).reduce((a, b) => a + b, 0)).toBe(1);
    expect(applyCuts(d, picks).quote.total).toBeLessThanOrEqual(d.quote.total - 2600);
  });
  it("starts with what the client said they can live without", () => {
    expect(suggestCuts(deal(), undefined, ["info.blog"])).toHaveProperty("info.blog");
  });
  it("says so when no mix of cuts gets there", () => {
    expect(suggestCuts(deal(), 500)).toBeNull();
  });
});

describe("room to negotiate", () => {
  it("is unknown until it is set", () => {
    expect(lowestPrice(deal())).toBeNull();
    expect(lowestPrice(deal(), { kind: "percent", value: 0 })).toBeNull();
    expect(suggestDiscount(deal(), undefined, 10000)).toBeNull();
  });
  it("works as a percentage or an amount", () => {
    const d = deal();
    expect(lowestPrice(d, { kind: "percent", value: 10 })).toBe(Math.ceil(d.quote.total * 0.9));
    expect(lowestPrice(d, { kind: "amount", value: 2000 })).toBe(d.quote.total - 2000);
  });
  it("does not shrink each time the client asks again", () => {
    const d = deal();
    const room = { kind: "percent", value: 10 } as const;
    const low = lowestPrice(d, room)!;
    const once = applyDiscount(d, low);
    expect(lowestPrice(once, room)).toBe(low);
    expect(suggestDiscount(once, room, 5000)).toBeNull();
  });
  it("never suggests less than the lowest price", () => {
    const d = deal();
    const room = { kind: "amount", value: 1500 } as const;
    expect(suggestDiscount(d, room, 100)).toBe(d.quote.total - 1500);
    expect(suggestDiscount(d, room, d.quote.total - 700)).toBe(d.quote.total - 700);
    expect(suggestDiscount(d, room)!).toBeGreaterThan(d.quote.total - 1500);
  });
  it("gives exactly the price offered, whatever the tax", () => {
    for (const taxPct of [0, 5, 18]) {
      const d = deal({ taxPct });
      for (let total = d.quote.total - 40; total < d.quote.total; total++) {
        const next = applyDiscount(d, total);
        expect(next.quote.total).toBe(total);
        addsUp(next);
        expect(fullTotal(next)).toBe(d.quote.total);
      }
    }
  });
  it("keeps a discount in proportion when work is cut after it", () => {
    const d = applyDiscount(deal(), Math.round(deal().quote.total * 0.9));
    const next = applyCuts(d, { pages: 2 });
    addsUp(next);
    expect(next.quote.total / fullTotal(next)).toBeCloseTo(0.9, 2);
  });
  it("shows the discount in the quote text", () => {
    expect(quoteToText(applyDiscount(deal(), 15000).quote, { projectName: "Bakery" })).toMatch(/Discount: -₹/);
  });
});

describe("reading a price push", () => {
  it.each([["12000 mein kar do", 12000], ["can you do it for 12,000?", 12000], ["12k final karo", 12000], ["12 hazaar mein ho jayega?", 12000], ["15k se 12k kar do bhai", 12000]])("%s", (t, n) => {
    expect(askedPrice(t, 16700)).toBe(n);
  });
  it.each(["10% off milega?", "150 pages ka catalogue hai", "call me on 9876543210", "thoda kam karo na", "20000 is fine"])("finds no lower price in: %s", (t) => {
    expect(askedPrice(t, 16700)).toBeUndefined();
  });
  it("does not read a date as a price", () => {
    expect(pricesIn("by 20-01-2027")).toEqual([]);
  });
  it.each(["thoda kam karo na", "Can you reduce the price a bit?", "bahut mehnga hai", "budget thoda tight hai", "any discount?", "this is too costly"])("notices: %s", (t) => {
    expect(looksLikePushback(t)).toBe(true);
  });
  it.each(["Please go ahead", "Can you add a blog?", "Looks good, thanks", "kaam shuru karo"])("ignores: %s", (t) => {
    expect(looksLikePushback(t)).toBe(false);
  });
  it("tells Hinglish from English", () => {
    expect(looksHinglish("bhai thoda kam karo na")).toBe(true);
    expect(looksHinglish("Can you do it for less?")).toBe(false);
  });
});

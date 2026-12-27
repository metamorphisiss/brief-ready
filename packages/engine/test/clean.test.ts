import { describe, expect, it } from "vitest";
import { clean, detectSourceType, needsRoleMapping } from "../src";
import { FIXTURES } from "./fixtures";

describe("cleaning fixtures (12)", () => {
  it.each(FIXTURES)("$name", (f) => {
    const r = clean(f.input);
    expect(r.messages.map((m) => ({ speaker: m.speaker, text: m.text }))).toEqual(f.expect);
    if (f.dropped !== undefined) expect(r.dropped.length).toBe(f.dropped);
    if (f.dateOrder) expect(r.dateOrder).toBe(f.dateOrder);
  });

  it("every message text is an exact slice of the original (so highlights map to untouched text)", () => {
    for (const f of FIXTURES) {
      const r = clean(f.input);
      for (const m of r.messages) expect(f.input.slice(m.source.start, m.source.end)).toBe(m.text);
    }
  });

  it("every dropped line is also an exact slice of the original", () => {
    for (const f of FIXTURES) {
      const r = clean(f.input);
      for (const d of r.dropped) expect(f.input.slice(d.source.start, d.source.end)).toBe(d.text);
    }
  });
});

describe("source detection and roles", () => {
  it("detects WhatsApp, email and plain", () => {
    expect(detectSourceType(FIXTURES[0].input)).toBe("whatsapp");
    expect(detectSourceType(FIXTURES[6].input)).toBe("email");
    expect(detectSourceType(FIXTURES[10].input)).toBe("plain");
  });
  it("guesses DD/MM and says it guessed when the dates are ambiguous", () => {
    const r = clean("[03/04/2026, 10:00:00] A: need a site\n[03/04/2026, 10:01:00] A: by june");
    expect(r.dateOrder).toBe("DMY");
    expect(r.dateOrderGuessed).toBe(true);
    expect(r.messages[0].timestamp).toBe("2026-04-03T10:00");
  });
  it("infers MM/DD when a value is above 12 in the second slot", () => {
    const r = clean("1/13/26, 2:40 PM - Sam: hello world site\n1/14/26, 2:41 PM - Sam: need five pages");
    expect(r.dateOrder).toBe("MDY");
    expect(r.dateOrderGuessed).toBe(false);
    expect(r.messages[0].timestamp).toBe("2026-01-13T14:40");
  });
  it("applies a role map and meName", () => {
    const text = "12/01/2026, 10:15 - Rohan: need a site\n12/01/2026, 10:16 - Priya: which pages?";
    expect(clean(text, { roles: { Rohan: "client", Priya: "me" } }).messages.map((m) => m.role)).toEqual(["client", "me"]);
    expect(clean(text, { meName: "priya" }).messages.map((m) => m.role)).toEqual(["unknown", "me"]);
  });
  it("asks for role mapping only when nobody is mapped", () => {
    const text = "12/01/2026, 10:15 - Rohan: need a site\n12/01/2026, 10:16 - Priya: which pages?";
    expect(needsRoleMapping(clean(text))).toBe(true);
    expect(needsRoleMapping(clean(text, { meName: "Priya" }))).toBe(false);
  });
  it("notes are the freelancer's own words", () => {
    const r = clean("call notes: wants a shop", { sourceType: "notes" });
    expect(r.messages[0].role).toBe("me");
  });
  it("empty paste gives no messages", () => {
    expect(clean("   \n  ").messages).toEqual([]);
  });
});

describe("regression: the client's words are not cleaned away", () => {
  const kept = (text: string) => clean(text).messages.map((m) => m.text);
  const dropped = (text: string) => clean(text).dropped.map((d) => d.text);
  const slices = (text: string) => {
    const r = clean(text);
    for (const x of [...r.messages, ...r.dropped]) expect(text.slice(x.source.start, x.source.end)).toBe(x.text);
  };

  it("email: a reply typed under the quoted message is kept", () => {
    const text = "On Mon, 8 Dec 2025 at 10:00, Priya <p@x.com> wrote:\n> What is your budget?\n> When is the deadline?\n\nBudget is Rs 40000.\nDeadline is 15 Jan.";
    expect(kept(text)).toEqual(["Budget is Rs 40000.\nDeadline is 15 Jan."]);
    slices(text);
  });
  it("email: answers typed between the quoted questions are kept, without the questions", () => {
    const text = "On Mon, 8 Dec 2025 at 10:00, Priya <p@x.com> wrote:\n> What is your budget?\nRs 40000 in total\n> When is the deadline?\nBy 15 Jan";
    expect(kept(text)).toEqual(["Rs 40000 in total", "By 15 Jan"]);
    slices(text);
  });
  it("email: old text with no > marks after 'wrote:' is still dropped", () => {
    expect(kept("Yes, go ahead with the shop.\n\nOn Mon, 8 Dec 2025 at 10:00, Priya <p@x.com> wrote:\nShall I build a shop?")).toEqual(["Yes, go ahead with the shop."]);
  });
  it("email: requests after 'Thanks' are kept", () => {
    const text = "From: Rohan <r@x.com>\nSubject: site\n\nWe need a site.\nThanks\nAlso the budget is Rs 40000.\nDeadline 15 Jan.";
    expect(kept(text)).toEqual(["We need a site.", "Also the budget is Rs 40000.\nDeadline 15 Jan."]);
    slices(text);
  });
  it("email: a P.S. under the signature is kept, the signature is not", () => {
    const text = "Subject: site\nFrom: Rohan <r@x.com>\nTo: Priya\n\nWe need a site.\nRegards,\nRohan Mehta\n+91 98765 43210\nP.S. We also need a blog.";
    expect(kept(text).join("|")).toContain("P.S. We also need a blog.");
    expect(dropped(text)).toEqual(expect.arrayContaining(["Regards,", "Rohan Mehta", "+91 98765 43210"]));
  });
  it("email: an ordinary signature is still cut", () => {
    expect(kept("From: Rohan <r@x.com>\nSubject: site\n\nWe need a site.\n\nThanks,\nRohan Mehta\nOwner, Rohan's Bakery\nwww.rohansbakery.in")).toEqual(["We need a site."]);
  });
  it("WhatsApp: text before the first timestamp is listed as left out, and can be kept", () => {
    const text = "Budget is Rs 40000 total\nand no blog\n[10/12/25, 9:14 am] Rohan: Hi, need a site\n[10/12/25, 9:15 am] Rohan: with a menu page";
    const r = clean(text);
    expect(r.dropped.map((d) => [d.text, d.reason])).toEqual([["Budget is Rs 40000 total\nand no blog", "no sender: before the first message"]]);
    expect(clean(text, { restore: [r.dropped[0].source.start] }).messages[0].text).toBe("Budget is Rs 40000 total\nand no blog");
    slices(text);
  });
});

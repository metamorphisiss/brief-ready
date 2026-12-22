import { describe, expect, it } from "vitest";
import { analyse, buildAiPayload, clean, findLeftoverIdentifiers, MaskState, maskMessages, maskText } from "../src";

const REF = new Date(Date.UTC(2026, 0, 3));
const state = () => new MaskState();
const mask = (t: string, names: string[] = []) => maskText(t, state(), { names, ref: REF });

describe("identifiers", () => {
  it.each([
    ["Call me on +91 98765 43210", "PHONE"],
    ["Call 98765-43210 after 6", "PHONE"],
    ["mail rohan.m@gmail.com today", "EMAIL"],
    ["see https://user:pass@site.com/x", "URL"],
    ["card 4111 1111 1111 1111 expires soon", "CARD"],
    ["my PAN is ABCDE1234F", "ID"],
    ["GSTIN 27ABCDE1234F1Z5 for invoice", "ID"],
    ["Aadhaar 2345 6789 0123", "ID"],
    ["pay to rohan@okaxis please", "ACCOUNT"],
    ["we are at 12 MG Road, Pune", "ADDRESS"],
    ["IBAN GB82 WEST 1234 5698 7654 32", "ACCOUNT"],
  ])("%s → [%s_n]", (text, type) => {
    const out = mask(text);
    expect(out).toContain(`[${type}_1]`);
  });
  it("does not treat a bad card number as a card (Luhn)", () => {
    expect(mask("order 4111 1111 1111 1112 shipped")).not.toContain("[CARD_");
  });
  it("same value gives the same token, different values different tokens", () => {
    const s = state();
    const a = maskText("a@x.com and b@y.com and a@x.com", s, { names: [] });
    expect(a).toBe("[EMAIL_1] and [EMAIL_2] and [EMAIL_1]");
  });
});

describe("names", () => {
  it("masks speakers, first names and greeting/sign-off names", () => {
    const out = mask("Hi Rohan, this is Rohan Mehta.\n- Asha", ["Rohan Mehta"]);
    expect(out).not.toMatch(/Rohan|Mehta|Asha/);
    expect(out).toContain("[PERSON_");
  });
  it("leaves ordinary capitalised words alone", () => {
    expect(mask("Hello team, Pages: Home and About")).toContain("Pages: Home and About");
  });
});

describe("numbers read locally, tokenised for the AI", () => {
  it("hides amounts, dates and the number in counts", () => {
    const out = mask("Budget ₹50,000, live by 15 Jan, need 5 pages and up to 10 products");
    expect(out).toContain("[AMOUNT_1]");
    expect(out).toContain("[DATE_1]");
    expect(out).toMatch(/\[COUNT_\d\] pages/);
    expect(out).not.toMatch(/50,000|15 Jan/);
  });
  it("keeps vague words visible so the model can reason about them", () => {
    const out = mask("Need it ASAP, modern and clean, a few pages");
    expect(out).toBe("Need it ASAP, modern and clean, a few pages");
  });
});

describe("restore round trip", () => {
  it("restoring the masked text gives back the original", () => {
    const text = "Hi Rohan, mail rohan@bakery.in or call +91 98765 43210. Budget is around 40-50k, need it by 15 Jan, 5 pages.";
    const s = state();
    const out = maskText(text, s, { names: [], ref: REF });
    expect(out).not.toBe(text);
    expect(s.restore(out)).toBe(text);
  });
});

describe("the AI request body contains no identifiers", () => {
  const chat = `[12/01/2026, 10:15:30] Rohan Mehta: Hi Priya, I need a shop for my bakery. Call +91 98765 43210 or rohan.m@gmail.com
[12/01/2026, 10:16:02] Rohan Mehta: Pay to rohan@okaxis. Card 4111 1111 1111 1111. PAN ABCDE1234F
[12/01/2026, 10:17:00] Rohan Mehta: We are at 12 MG Road, Pune. Site: https://user:pw@rohanbakery.com/admin. Budget ₹50,000 by 15 Jan.
[12/01/2026, 10:18:00] Priya: Thanks Rohan!`;
  it("eight identifier types yield zero leaks", () => {
    const a = analyse(chat, { now: REF, roles: { "Rohan Mehta": "client", Priya: "me" } });
    const { payload, leaks } = buildAiPayload(a.clean.messages, a.evaluation, { ref: REF });
    const body = JSON.stringify(payload);
    expect(leaks).toEqual([]);
    for (const secret of ["98765", "rohan.m@gmail.com", "okaxis", "4111", "ABCDE1234F", "MG Road", "user:pw", "Rohan", "Mehta", "Priya", "50,000", "15 Jan"]) {
      expect(body).not.toContain(secret);
    }
    // roles survive, names do not
    expect(payload.messages.map((m) => m.role)).toEqual(["client", "client", "client", "me"]);
  });
  it("the leak check really finds leaks", () => {
    expect(findLeftoverIdentifiers("call +91 98765 43210", [])).not.toEqual([]);
    expect(findLeftoverIdentifiers("hi Rohan", ["Rohan Mehta"])).toEqual(["Rohan"]);
  });
  it("lists the unresolved points with what would settle each", () => {
    const a = analyse(chat, { now: REF });
    const { payload } = buildAiPayload(a.clean.messages, a.evaluation, { ref: REF });
    expect(payload.points.length).toBeGreaterThan(0);
    expect(payload.points.every((p) => p.settledBy.length > 3)).toBe(true);
  });
  it("masking messages keeps ids aligned with the originals", () => {
    const c = clean(chat);
    const { messages } = maskMessages(c.messages, { ref: REF });
    expect(messages.map((m) => m.id)).toEqual(c.messages.map((m) => m.id));
  });
});

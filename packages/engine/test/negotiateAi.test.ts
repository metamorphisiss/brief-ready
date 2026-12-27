import { describe, expect, it } from "vitest";
import { buildHttpRequest, buildReadRequest, buildWriteRequest, chainFromEnv, checkReading, createRouterState, fillGaps, hideForReply, negotiatorChain, parseRead, parseWrite, replyProblem, routeAi, type FetchLike, type Gap, type ReadOutput } from "../src";

const items = [{ id: "pages", label: "Pages" }, { id: "info.blog", label: "Blog" }];
const read = (p: Partial<ReadOutput>): ReadOutput => ({ price_quote: "", can_drop: [], extras: [], suggestion: "cut", why: "", ...p });

describe("what leaves the device", () => {
  it.each(["12000 mein kar do", "10% off milega?", "5 pages for 12,000?", "15k se 12k kar do", "Rohan here, call 9876543210"])("hides every number and name in: %s", (t) => {
    const h = hideForReply(t, ["Rohan Mehta"]);
    expect(h.text.replace(/\[[A-Z]+_\d+\]/g, "")).not.toMatch(/\d|Rohan/);
    expect(h.leaks).toEqual([]);
    expect(h.state.restore(h.text)).toBe(t);
  });
});

describe("reading", () => {
  const text = "bhai 12000 mein kar do, blog abhi nahi chahiye. aur ek gallery bhi add kar do";
  const h = hideForReply(text, ["Rohan"]);
  it("keeps the client's exact words and real items only", () => {
    const r = checkReading(text, items, read({
      price_quote: h.text.slice(0, h.text.indexOf(",")), can_drop: ["info.blog", "made.up"],
      extras: [{ what: "add a gallery", quote: "ek gallery bhi add kar do" }, { what: "Logo", quote: "please design a logo" }],
    }), h.state);
    expect(r).toMatchObject({ wantsLess: true, priceQuote: "bhai 12000 mein kar do", canDrop: ["info.blog"], extras: [{ what: "Gallery", quote: "ek gallery bhi add kar do" }] });
  });
  it("does not claim they want a lower price without their words for it", () => {
    const t = "Please start on Monday";
    expect(checkReading(t, items, read({ price_quote: "too expensive" }), hideForReply(t, []).state).wantsLess).toBe(false);
  });
  it("reads fenced JSON and refuses the wrong shape", () => {
    expect(parseRead("```json\n" + JSON.stringify(read({})) + "\n```").ok).toBe(true);
    expect(parseRead('{"suggestion":"beg"}').ok).toBe(false);
    expect(parseWrite('{"message":""}').ok).toBe(false);
  });
});

describe("checking a written reply", () => {
  const gaps: Gap[] = ["CLIENT", "OLD_PRICE", "NEW_PRICE"];
  it("accepts one that leaves the price to the app, and fills it in", () => {
    const m = "Hi [CLIENT]! Blog hata dein toh [NEW_PRICE] mein ho jayega. Chalega?";
    expect(replyProblem(m, "cut", gaps)).toBeNull();
    expect(fillGaps(m, { CLIENT: "Rohan", NEW_PRICE: "₹13,900" })).toBe("Hi Rohan! Blog hata dein toh ₹13,900 mein ho jayega. Chalega?");
  });
  it.each([
    "I can do it for 12000, not [NEW_PRICE].", "[NEW_PRICE] with 10% off", "[NEW_PRICE], or ten thousand if you pay today", "[NEW_PRICE] [FREE_GIFT]",
    "[NEW_PRICE] is fine, you said [AMOUNT_1]", "[NEW_PRICE] ya १०००० final", "Happy to lower it. Okay?",
    "Main [NEW_PRICE] mein kar dunga", "[NEW_PRICE] offer kar rahi hoon",
  ])("refuses: %s", (m) => {
    expect(replyProblem(m, "cut", gaps)).not.toBeNull();
  });
  it("needs the new date when the date moves", () => {
    expect(replyProblem("[NEW_PRICE] works. Okay?", "cut", [...gaps, "NEW_DATE"])).not.toBeNull();
  });
});

describe("the request", () => {
  const ENV = { GROQ_API_KEY: "g", OPENROUTER_API_KEY: "o", GEMINI_API_KEY: "m" };
  it("tries the stronger Groq model first and keeps every link", () => {
    const links = chainFromEnv(ENV);
    expect(negotiatorChain(links).slice(0, 3).map((l) => l.id)).toEqual(["groq_secondary", "groq_primary", "gemini"]);
    expect(negotiatorChain(links)).toHaveLength(links.length);
  });
  it("asks for its own answer shape", () => {
    const body = JSON.parse(buildHttpRequest(negotiatorChain(chainFromEnv(ENV))[0], buildReadRequest({ message: "hi", items })).body);
    expect(body.response_format.json_schema.name).toBe("client_reply");
  });
  it("moves on when a model answers in the wrong shape", async () => {
    const answers = ['{"nope":1}', '{"nope":1}', '{"message":"[NEW_PRICE] ok?"}'];
    const fetch: FetchLike = async () => ({ status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ choices: [{ message: { content: answers.shift() } }] }) });
    const request = buildWriteRequest({ message: "", approach: "cut", removed: ["Blog"], covers: [], extras: [], gaps: ["NEW_PRICE"], tone: "friendly", language: "english", channel: "whatsapp" });
    const r = await routeAi({ links: negotiatorChain(chainFromEnv(ENV)), fetch, state: createRouterState(), request, parse: parseWrite });
    expect(r.ok && [r.link.id, r.output.message]).toEqual(["groq_primary", "[NEW_PRICE] ok?"]);
  });
});

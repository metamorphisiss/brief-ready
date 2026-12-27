import { describe, expect, it } from "vitest";
import { analyse, buildAiPayload, buildAiRequest, clean, findLeftoverIdentifiers, locateQuote, maskMessages, MaskState, maskText } from "../src";

const REF = new Date(Date.UTC(2026, 0, 3));
const mask = (t: string) => maskText(t, new MaskState(), { names: [], ref: REF });

describe("names inside a message", () => {
  it.each([
    ["Anita Desai will approve the design.", /Anita|Desai/],
    ["Please ask Vikram for the logo.", /Vikram/],
    ["please ask vikram for the logo", /vikram/],
    ["Vikram has the photos.", /Vikram/],
    ["VIKRAM will pay you", /VIKRAM/],
    ["My partner Zubin decides the colours.", /Zubin/], // not on any name list
    ["Zubin will send the photos.", /Zubin/],
    ["my name is zubin and i run a bakery", /zubin/],
    ["Speak to Dr. Oberoi about the text.", /Oberoi/],
    ["The owner is A. Contractor.", /Contractor/],
    ["Owner: Zubin Contractor", /Zubin|Contractor/],
    ["Vikram's sister Leela writes the blog.", /Vikram|Leela/],
    ["Harpreet, please send it.", /Harpreet/],
    ["Harpreet: he is my brother", /Harpreet/],
    ["Contact Sean O'Brien or Maria D'Souza.", /Sean|O'Brien|Maria|D'Souza/],
    ["Final call is by (Vikram) and [Anita].", /Vikram|Anita/],
  ])("%s", (text, secret) => {
    const out = mask(text);
    expect(out).not.toMatch(secret);
    expect(out).toContain("[PERSON_1]");
  });

  it("hides a name everywhere once any message gives it away", () => {
    const { messages } = maskMessages(clean("[12/01/2026, 10:15:30] Rohan: My partner Zubin decides.\n[12/01/2026, 10:16:30] Rohan: Zubin, not me.").messages, { ref: REF });
    expect(JSON.stringify(messages)).not.toContain("Zubin");
  });
});

describe("ordinary words stay readable for the AI", () => {
  it.each([
    "Pages: Home, Our Cakes, Practice Areas and Contact.",
    "Website with Home, About, Practice Areas and Contact pages.",
    "We want WhatsApp, Instagram and Google Maps on the site.",
    "Customers will order online. Everything is ready. Photos are attached.",
    "Will you write the text? Mark the sale items in red. May be later.",
    "Payment by UPI or Razorpay. Hosting on Shopify.",
    "English and Hindi both. Launch before Diwali.",
    "We Need A Modern Website With Online Booking And Clean Design",
    "Quality is key. Honestly, it is fine. Unfortunately, nothing is ready.",
    "Need it ASAP, SEO and a blog please",
  ])("%s", (text) => expect(mask(text)).toBe(text));
});

describe("the AI request", () => {
  const text = "I run a bakery. Anita Desai will approve the design, please ask vikram for the logo. Vikram wants a modern look.";
  it("has no names from the message body, and says so honestly", () => {
    const a = analyse(text, { now: REF });
    const { payload, leaks } = buildAiPayload(a.clean.messages, a.evaluation, { ref: REF });
    expect(leaks).toEqual([]);
    expect(buildAiRequest(payload, "informational").user).not.toMatch(/Anita|Desai|vikram/i);
  });
  it("a quote with a hidden name is still found in the original", () => {
    const s = new MaskState();
    expect(locateQuote(text, s.restore(maskText(text, s, { names: [], ref: REF })))).toEqual({ start: 0, end: text.length });
  });
  it("the second check catches a known name nobody told it about", () => {
    expect(findLeftoverIdentifiers(JSON.stringify({ text: "Hello\nVikram has the logo" }))).toEqual(["Vikram"]);
    expect(findLeftoverIdentifiers("[PERSON_1] has the logo")).toEqual([]);
  });
});

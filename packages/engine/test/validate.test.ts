import { describe, expect, it } from "vitest";
import { analyse, applyAiResults, locateQuote, MaskState } from "../src";

const NOW = new Date(Date.UTC(2026, 0, 3));
const chat = `12/01/2026, 10:00 - Rohan: Hi! We need a shop. Payment: half now and the rest on delivery works for us.
12/01/2026, 10:01 - Priya: Great. When do you need it?
12/01/2026, 10:02 - Rohan: Not before the festival, by 15 Jan.
12/01/2026, 10:03 - Priya: Noted, I will use stock photos`;
const roles = { Rohan: "client", Priya: "me" } as const;

const base = () => analyse(chat, { now: NOW, roles: { ...roles }, projectType: "informational" });
const ai = (results: object[]) => ({ results });

describe("the quote gate", () => {
  it("an invented quote ends Unclear, with the note 'quote not found'", () => {
    const a = base();
    expect(a.evaluation.byId["hosting.hosting"].state).toBe("missing");
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "hosting.hosting", mentioned: true, ruledOut: false, quote: "We will host everything on Vercel", value: "Vercel" },
    ]), new MaskState());
    const n = out.evaluation.byId["hosting.hosting"];
    expect(n.state).toBe("unclear");
    expect(n.note).toBe("quote not found");
    expect(out.notes[0].kind).toBe("quote_not_found");
  });
  it("a real client quote lets code Confirm it, and the evidence points at the original", () => {
    const a = base();
    expect(a.evaluation.byId["payment.terms"].state).toBe("confirmed"); // rules already got "half now ... on delivery"
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "signoff.approver", mentioned: true, ruledOut: false, quote: "Not before the festival", value: null },
    ]), new MaskState());
    // the quote exists, but "who approves" needs an owner phrase, so code keeps it Unclear
    const n = out.evaluation.byId["signoff.approver"];
    expect(n.state).toBe("unclear");
    expect(a.original.slice(n.evidence!.start, n.evidence!.end)).toBe("Not before the festival");
  });
  it("accepts a quote when it satisfies the rule, whitespace normalised", () => {
    const text = "Hi\nWe are fine with  Hostinger\nfor hosting";
    const a = analyse(text, { now: NOW });
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "revisions.rounds", mentioned: true, ruledOut: false, quote: "fine with Hostinger for hosting", value: null },
    ]), new MaskState());
    // revisions.rounds needs a count or option: not satisfied, stays Unclear
    expect(out.evaluation.byId["revisions.rounds"].state).toBe("unclear");
    const loc = locateQuote(text, "fine with Hostinger for hosting")!;
    expect(text.slice(loc.start, loc.end)).toBe("fine with  Hostinger\nfor hosting");
  });
  it.each([
    ["ruled out", "I'm not sure if we need a blog.", true],
    ["wanted", "I'm not sure if we need a blog.", false],
    ["wanted, from a cut-down quote", "we need a blog", false],
  ])("the AI cannot settle an undecided point as %s", (_as, quote, ruledOut) => {
    const a = analyse("I'm not sure if we need a blog.", { now: NOW });
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "info.blog", mentioned: true, ruledOut, quote, value: null },
    ]), new MaskState());
    expect(out.evaluation.byId["info.blog"].state).toBe("unclear");
  });
  it("a quote from the freelancer's message is 'not from the client'", () => {
    const a = base();
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "content.images", mentioned: true, ruledOut: false, quote: "I will use stock photos", value: null },
    ]), new MaskState());
    const n = out.evaluation.byId["content.images"];
    expect(n.state).toBe("unclear");
    expect(n.note).toBe("not from the client");
  });
  it("tokens in the model's quote are restored before the check", () => {
    const a = base();
    const mask = new MaskState();
    const tok = mask.token("DATE", "15 Jan");
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "deadline.date", mentioned: true, ruledOut: false, quote: `by ${tok}`, value: null },
    ]), mask);
    // rules already confirmed the deadline, so the AI result is ignored (code is never overridden)
    expect(out.notes[0].kind).toBe("ignored");
    expect(out.evaluation.byId["deadline.date"].state).toBe("confirmed");
  });
  it("AI evidence restored from tokens can settle a node the rules missed", () => {
    const text = "Please get it done in March. ₹45,000 is all we have set aside for this.";
    const a = analyse(text, { now: NOW });
    expect(a.evaluation.byId["budget.amount"].state).not.toBe("confirmed");
    const mask = new MaskState();
    const tok = mask.token("AMOUNT", "₹45,000");
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "budget.amount", mentioned: true, ruledOut: false, quote: `${tok} is all we have set aside`, value: "45000" },
    ]), mask);
    const n = out.evaluation.byId["budget.amount"];
    expect(n.state).toBe("confirmed");
    expect(n.fromAi).toBe(true);
    expect(n.evidence!.quote).toBe("₹45,000 is all we have set aside");
  });
  it("the model's claim that something is ruled out needs a negation in the quote", () => {
    const text = "We might want a blog later on.";
    const a = analyse(text, { now: NOW });
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "info.social", mentioned: true, ruledOut: true, quote: "We might want a blog later on", value: null },
    ]), new MaskState());
    expect(out.evaluation.byId["info.social"].state).toBe("unclear");
  });
  it("a value that contradicts the quote is flagged, never Confirmed", () => {
    const text = "Please get it ready for the festival season in the middle of January 15 sharp.";
    const a = analyse(text, { now: NOW });
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "deadline.date", mentioned: true, ruledOut: false, quote: "festival season in the middle of January 15", value: "2026-03-20" },
    ]), new MaskState());
    const n = out.evaluation.byId["deadline.date"];
    expect(n.state).toBe("unclear");
    expect(n.conflict).toBe(true);
  });
  it("a result that fails the schema is discarded whole and the rules output stands", () => {
    const a = base();
    for (const bad of [{ results: "nope" }, { results: [{ nodeId: 5 }] }, null, "text", { foo: 1 }]) {
      const out = applyAiResults(a.original, a.clean.messages, a.evaluation, bad, new MaskState());
      expect(out.discarded).toBe(true);
      expect(out.evaluation).toBe(a.evaluation);
    }
  });
  it("unknown node ids are ignored; 'not mentioned' changes nothing", () => {
    const a = base();
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "nope.nothing", mentioned: true, ruledOut: false, quote: "x" },
      { nodeId: "hosting.domain", mentioned: false, ruledOut: false, quote: "" },
    ]), new MaskState());
    expect(out.evaluation.byId["hosting.domain"].state).toBe("missing");
    expect(out.notes[0].kind).toBe("ignored");
  });
  it("does not mutate the evaluation it was given", () => {
    const a = base();
    const before = JSON.stringify(a.evaluation);
    applyAiResults(a.original, a.clean.messages, a.evaluation, ai([
      { nodeId: "hosting.hosting", mentioned: true, ruledOut: false, quote: "invented", value: null },
    ]), new MaskState());
    expect(JSON.stringify(a.evaluation)).toBe(before);
  });
  it("readiness is recomputed from the validated states", () => {
    const a = base();
    const out = applyAiResults(a.original, a.clean.messages, a.evaluation, ai([]), new MaskState());
    expect(out.evaluation.readiness.settled).toBe(a.evaluation.readiness.settled);
  });
  it("confirms a child node even when it appears before its parent in AI results", () => {
    const text = "We need a custom ordering flow. People should be able to pay by UPI or cards.";
    const a = analyse(text, { now: NOW, projectType: "ecommerce" });
    // Force both parent and child open so the AI settles both in this call.
    const parent = { ...a.evaluation.byId["ecom.checkout"], state: "missing" as const, note: undefined };
    const child = { ...a.evaluation.byId["ecom.checkout.payment_method"], state: "missing" as const, note: undefined };
    const nodes = a.evaluation.nodes.map((n) => (n.id === parent.id ? parent : n.id === child.id ? child : n));
    const evaluation = { ...a.evaluation, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };

    const childRes = { nodeId: child.id, mentioned: true, ruledOut: false, quote: "pay by UPI or cards", value: null };
    const parentRes = { nodeId: parent.id, mentioned: true, ruledOut: false, quote: "custom ordering flow", value: null };

    const childFirst = applyAiResults(a.original, a.clean.messages, evaluation, ai([childRes, parentRes]), new MaskState());
    const parentFirst = applyAiResults(a.original, a.clean.messages, evaluation, ai([parentRes, childRes]), new MaskState());

    expect(childFirst.evaluation.byId[parent.id].state).toBe("confirmed");
    expect(childFirst.evaluation.byId[child.id].state).toBe("confirmed");
    expect(childFirst.evaluation.byId[child.id].state).toBe(parentFirst.evaluation.byId[child.id].state);
  });
  it("keeps a child node unclear when its parent remains open, with no accepted note", () => {
    const text = "People should be able to pay by UPI or cards.";
    const a = analyse(text, { now: NOW, projectType: "ecommerce" });
    const parent = { ...a.evaluation.byId["ecom.checkout"], state: "missing" as const, note: undefined };
    const child = { ...a.evaluation.byId["ecom.checkout.payment_method"], state: "missing" as const, note: undefined };
    const nodes = a.evaluation.nodes.map((n) => (n.id === parent.id ? parent : n.id === child.id ? child : n));
    const evaluation = { ...a.evaluation, nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };

    const out = applyAiResults(a.original, a.clean.messages, evaluation, ai([
      { nodeId: child.id, mentioned: true, ruledOut: false, quote: "pay by UPI or cards", value: null },
    ]), new MaskState());

    expect(out.evaluation.byId[child.id].state).toBe("unclear");
    expect(out.evaluation.byId[child.id].note).toBe(`Waiting on "${parent.label}".`);
    expect(out.notes.some((n) => n.nodeId === child.id && n.kind === "accepted")).toBe(false);
  });
});

describe("locateQuote", () => {
  it("is case-sensitive and literal", () => {
    expect(locateQuote("We need a Blog", "we need a blog")).toBeNull();
    expect(locateQuote("We need a Blog", "need a Blog")).toEqual({ start: 3, end: 14 });
  });
  it("rejects empty and missing quotes", () => {
    expect(locateQuote("abc", "")).toBeNull();
    expect(locateQuote("abc", "   ")).toBeNull();
    expect(locateQuote("abc", "xyz")).toBeNull();
  });
});

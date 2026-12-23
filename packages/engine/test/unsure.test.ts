/** When a word can mean something else, the rules flag the point instead of claiming it. */
import { describe, expect, it } from "vitest";
import { analyse } from "../src/analyse";
import { applyProviderOutput, prepareAiCheck } from "../src/ai/check";

const read = (text: string) => analyse(text).evaluation.byId;

const TRICKY: [string, string][] = [
  ["info.booking", "i am a booking agent for musicians"],
  ["info.booking", "check the availability of the domain"],
  ["info.accounts", "i will log in to hostinger and give you access"],
  ["info.accounts", "you will need to sign up for hosting"],
  ["info.accounts", "our gym sells membership plans"],
  ["info.payment", "we are a charity that collects food donations"],
  ["info.payment", "i will accept your payment terms"],
  ["info.delivery", "we are on swiggy already so no need for that"],
  ["features.core", "i will send you the login details for our old site"],
  ["features.core", "please fill the form i sent you"],
  ["features.core", "let's chat tomorrow about the project"],
  ["features.core", "i found you through a google search"],
  ["budget.amount", "we charge 500 per haircut"],
  ["budget.amount", "our rooms cost 3000 a night"],
  ["deadline.date", "we have been open since 1998"],
  ["look.style", "we sell black coffee and green tea"],
  ["look.style", "our red velvet cake is famous"],
  ["content.text", "text me on whatsapp"],
  ["signoff.approver", "i cannot decide what to name the shop"],
  ["info.social", "my whatsapp number is 98765 43210"],
];

const SURE: [string, string][] = [
  ["features.core", "i want a chat on the website"],
  ["features.core", "people should be able to search"],
  ["features.core", "allows booking"],
  ["look.style", "make it black and gold"],
  ["look.style", "navy and cream"],
  ["info.social", "show a whatsapp button on the site"],
  ["budget.amount", "what will this cost"],
  ["signoff.approver", "the owner decides"],
  ["content.text", "i will write the content"],
  ["content.text", "we have the content ready"],
  ["features.core", "need a gallery"],
  ["features.core", "booking is a must"],
  ["features.core", "login for staff"],
  ["features.core", "there must be a dashboard"],
  ["look.style", "i want it mostly green with some gold"],
];

describe("a doubtful match is never settled", () => {
  it.each(TRICKY)('%s: "%s"', (id, s) => {
    const n = read(s)[id];
    expect(!n || n.state === "missing" || n.state === "ruled_out" || (n.state === "unclear" && n.unsure === true), `${id} is ${n?.state}`).toBe(true);
  });
});

describe("a plain request is not flagged", () => {
  it.each(SURE)('%s: "%s"', (id, s) => {
    const n = read(s)[id];
    expect(!!n && n.state !== "missing" && !n.unsure, `${id} is ${n?.state}${n?.unsure ? " and unsure" : ""}`).toBe(true);
  });

  it("one plain mention outweighs a doubtful one", () => {
    const b = read("let's chat tomorrow. people should be able to book a table");
    expect(b["features.core"].unsure).toBeFalsy();
    expect(b["features.core"].evidences.map((e) => e.quote)).toEqual(["people should be able to book a table"]);
  });

  it("a doubtful mention raises no follow-up questions", () => {
    expect(read("our gym sells membership plans")["info.accounts"]).toBeUndefined();
  });
});

describe("the AI settles what the rules were unsure of", () => {
  const text = "we sell black coffee and green tea. our gym is on swiggy";
  const run = (answer: (id: string) => { status: "not_mentioned" | "vague" | "specific"; quote: string }) => {
    const a = analyse(text);
    const prep = prepareAiCheck(a);
    if (!prep.ok) throw new Error(prep.reason);
    const nodes = prep.prepared.payload.points.map((p) => ({ nodeId: p.id, value: "", reason: "", ...answer(p.id) }));
    return applyProviderOutput(a, {}, prep.prepared, { nodes })!;
  };
  const no = { status: "not_mentioned" as const, quote: "" };

  it("sends the flagged points to the AI", () => {
    const prep = prepareAiCheck(analyse(text));
    expect(prep.ok && prep.prepared.payload.points.map((p) => p.id)).toContain("look.style");
  });

  it("drops a flagged point the AI does not find", () => {
    const out = run(() => no);
    expect(out.evaluation.byId["look.style"].state).toBe("missing");
    expect(out.evaluation.byId["look.style"].evidences).toHaveLength(0);
    expect(out.evaluation.byId["info.delivery"]).toBeUndefined();
    expect(out.changed).toContain("look.style");
  });

  it("clears the flag when the AI agrees", () => {
    const out = run((id) => (id === "info.delivery" ? { status: "vague", quote: "our gym is on swiggy" } : no));
    expect(out.evaluation.byId["info.delivery"].unsure).toBeFalsy();
    expect(out.evaluation.byId["info.delivery"].state).not.toBe("missing");
  });
});

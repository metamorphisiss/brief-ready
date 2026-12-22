import { describe, expect, it } from "vitest";
import { analyse } from "../src";

const NOW = new Date(Date.UTC(2026, 0, 3));
const roles = { Priya: "me", Rohan: "client" } as const;
const chat = (...lines: string[]) =>
  lines.map((l, i) => `12/01/2026, 10:${String(i).padStart(2, "0")} - ${l}`).join("\n");
const run = (text: string) => analyse(text, { now: NOW, roles: { ...roles }, projectType: "informational" }).evaluation.byId;

describe("reply context: an answer counts even without repeating the keyword", () => {
  it("a date answers 'when do you need it?'", () => {
    const e = run(chat("Priya: When do you need it live?", "Rohan: Let's aim for 15 Jan."));
    expect(e["deadline.date"].state).toBe("confirmed");
    expect(e["deadline.date"].evidence?.quote).toBe("Let's aim for 15 Jan.");
  });
  it("an amount answers 'what is your budget?'", () => {
    const e = run(chat("Priya: What budget do you have in mind?", "Rohan: Around 40-50k I think."));
    expect(e["budget.amount"].value).toBe("40000-50000 INR");
  });
  it("a bare 'No.' rules out what was asked about", () => {
    const e = run(chat("Priya: Do you want a blog?", "Rohan: No."));
    expect(e["info.blog"].state).toBe("ruled_out");
    expect(e["info.blog"].evidence?.quote).toBe("No.");
  });
  it("'not needed' answers a hosting question too", () => {
    const e = run(chat("Priya: Do you need hosting?", "Rohan: Not needed, we have it."));
    expect(e["hosting.hosting"].state).not.toBe("confirmed");
  });
  it("a date does not answer a question about something else", () => {
    const e = run(chat("Priya: What budget do you have in mind?", "Rohan: Let's aim for 15 Jan."));
    expect(e["budget.amount"].state).toBe("missing");
  });
  it("a 'yes' alone is not a specific answer", () => {
    const e = run(chat("Priya: Do you want a blog?", "Rohan: Yes."));
    expect(e["info.blog"].state).toBe("unclear");
  });
  it("only the client's next message answers, not a later one", () => {
    const e = run(chat("Priya: When do you need it live?", "Rohan: Hi", "Rohan: Also 15 Jan works"));
    // "Hi" is dropped as noise; the next kept client message is the answer
    expect(e["deadline.date"].state).toBe("confirmed");
  });
  it("the freelancer's own date never counts", () => {
    const e = run(chat("Priya: When do you need it live? I can do 20 Jan."));
    expect(e["deadline.date"].state).not.toBe("confirmed");
  });
});

describe("performance: a pasted wall of text must never hang", () => {
  const nasty: [string, string][] = [
    ["digits and spaces", "1 ".repeat(10000)],
    ["letters and spaces", "a ".repeat(10000)],
    ["long digit run", "9".repeat(20000)],
    ["commas and digits", "1,00,".repeat(4000)],
    ["dashes", "- ".repeat(10000)],
    ["words with 'pages'", "five big beautiful pages ".repeat(800)],
    ["no spaces", "x".repeat(20000)],
    ["email-like", "a@".repeat(8000)],
    ["a real-looking paste", "We need a website, modern and clean, 5 pages, budget 40-50k by 15 Jan. ".repeat(280)],
  ];
  it.each(nasty)("%s (20k chars) analyses in under 2 seconds", (_name, text) => {
    const t0 = Date.now();
    analyse(text.slice(0, 20000), { now: NOW });
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});

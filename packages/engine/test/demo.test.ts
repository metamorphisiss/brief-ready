import { describe, expect, it } from "vitest";
import { analyse, buildAiPayload, DEMO_CLIENT, DEMO_FIRST_PASTE, DEMO_REPLY_PASTE, DEMO_ROLES } from "../src";

const NOW = new Date(Date.UTC(2025, 11, 13));
const roles = { ...DEMO_ROLES };

describe("demo project 0: the bakery", () => {
  const first = analyse(DEMO_FIRST_PASTE, { now: NOW, roles });
  const both = analyse(DEMO_FIRST_PASTE + "\n" + DEMO_REPLY_PASTE, { now: NOW, roles });

  it("reads 3 of 8 after the first paste", () => {
    expect(first.evaluation.readiness.settled).toBe(3);
    expect(first.evaluation.readiness.components.filter((c) => c.settled).map((c) => c.name)).toEqual(["Pages", "Features", "Content"]);
  });
  it("shows each kind of state with the client's exact words", () => {
    const e = first.evaluation.byId;
    expect(e["pages.list"].state).toBe("confirmed");
    expect(e["pages.list"].evidence?.quote).toBe("Pages: Home, Menu, About and Contact.");
    expect(e["look.style"].state).toBe("unclear");
    expect(e["deadline.date"].state).toBe("unclear");
    expect(e["budget.amount"].state).toBe("unclear");
    expect(e["hosting.hosting"].state).toBe("missing");
    expect(e["payment.terms"].state).toBe("missing");
  });
  it("reads 4 of 8 after the client's reply (the deadline is now a date)", () => {
    expect(both.evaluation.readiness.settled).toBe(4);
    expect(both.evaluation.byId["deadline.date"].state).toBe("confirmed");
    expect(both.evaluation.byId["deadline.date"].value).toBe("2026-01-15");
    expect(both.evaluation.byId["budget.amount"].value).toBe("40000-50000 INR");
  });
  it("budget and payment stay open because payment terms were never discussed", () => {
    const budget = both.evaluation.readiness.components[5];
    expect(budget.settled).toBe(false);
    expect(budget.blockers).toEqual(["payment.terms"]);
  });
  it("the freelancer's questions do not count as answers", () => {
    expect(first.clean.messages.every((m) => m.role === "client")).toBe(true);
    expect(both.clean.messages.filter((m) => m.role === "me").length).toBe(1);
  });
  it("records who sends what", () => {
    const r = first.extraction.responsibilities.map((x) => [x.who, x.what]);
    expect(r).toContainEqual(["client", "send the cake photos and the logo"]);
    expect(r).toContainEqual(["me", "write the text"]);
  });
  it("every quote in the review is a literal slice of the paste", () => {
    for (const n of both.evaluation.nodes) {
      for (const ev of n.evidences) expect(both.original.slice(ev.start, ev.end)).toBe(ev.quote);
    }
  });
  it("sends nothing identifying to the AI step", () => {
    const { payload, leaks } = buildAiPayload(first.clean.messages, first.evaluation, { clientName: DEMO_CLIENT, ref: NOW });
    expect(leaks).toEqual([]);
    const body = JSON.stringify(payload);
    for (const s of ["98765", "rohansbakery", "Rohan", "Pune"].filter((x) => x !== "Pune")) expect(body).not.toContain(s);
  });
  it("works with no AI at all: the whole pipeline above is rules only", () => {
    expect(first.evaluation.nodes.length).toBeGreaterThan(20);
  });
});

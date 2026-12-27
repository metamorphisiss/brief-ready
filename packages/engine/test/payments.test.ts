import { describe, expect, it } from "vitest";
import { analyse, chaseList, clientSpeaker, defaultPlan, draftMessage, stuckPoints, type EarnProject, type Milestone } from "../src";

const TODAY = "2026-12-27";
const row = (id: string, m: Partial<Milestone> = {}): Milestone => ({ id, label: id, pct: 50, amount: 1000, status: "planned", ...m });
const project = (milestones: Milestone[], p: Partial<EarnProject> = {}): EarnProject => ({ id: "p", name: "Bakery", clientName: "Rohan", stage: "active", total: 2000, milestones, ...p });
const chase = (...ms: Milestone[]) => chaseList([project(ms)], TODAY);
const ids = (xs: { milestoneId: string }[]) => xs.map((x) => x.milestoneId);

describe("who to chase", () => {
  it("lists late money, the latest payment first, with the days", () => {
    const c = chase(row("a", { due: "2026-12-26" }), row("b", { due: "2026-12-01" }));
    expect(c.late.map((x) => [x.milestoneId, x.daysLate])).toEqual([["b", 26], ["a", 1]]);
    expect(c.late[0]).toMatchObject({ projectId: "p", clientName: "Rohan", amount: 1000 });
  });
  it("a payment due today is not late; one due within 7 days is coming up; later ones wait", () => {
    const c = chase(row("today", { due: TODAY }), row("week", { due: "2027-01-03" }), row("far", { due: "2027-01-04" }));
    expect(c.late).toEqual([]);
    expect(ids(c.soon)).toEqual(["today", "week"]);
  });
  it("shows unpaid rows without a date, and never paid or empty ones", () => {
    const c = chase(row("nodate"), row("paid", { status: "paid", due: "2026-12-01" }), row("zero", { amount: 0, due: "2026-12-01" }));
    expect(ids(c.undated)).toEqual(["nodate"]);
    expect([...c.late, ...c.reminded, ...c.soon]).toEqual([]);
  });
  it("a reminder pauses a late row for 3 days, then it comes back", () => {
    const c = chase(row("two", { due: "2026-12-01", remindedAt: "2026-12-25" }), row("three", { due: "2026-12-01", remindedAt: "2026-12-24" }));
    expect(ids(c.reminded)).toEqual(["two"]);
    expect(ids(c.late)).toEqual(["three"]);
  });
  it("counts days across a clock change", () => {
    expect(chaseList([project([row("a", { due: "2026-03-28" })])], "2026-03-30").late[0].daysLate).toBe(2);
  });
});

describe("a new payment plan", () => {
  it("the deposit is due the day the quote is accepted, so it can become late", () => {
    expect(defaultPlan(1000, 50, "2027-01-20", TODAY).map((m) => m.due)).toEqual([TODAY, "2027-01-20"]);
    expect(defaultPlan(1000, 100, "2027-01-20", TODAY).map((m) => m.due)).toEqual([TODAY]);
    expect(defaultPlan(1000, 0, "2027-01-20", TODAY).map((m) => m.due)).toEqual(["2027-01-20"]);
  });
});

describe("what could hold money up", () => {
  const stuck = (text: string, stage: EarnProject["stage"] = "active") => stuckPoints(analyse(text, { now: new Date(2026, 11, 27) }).evaluation, stage).map((n) => n.id);
  it("names only the points that decide when you get paid", () => {
    expect(stuck("I need a website for my bakery.")).toEqual(["deadline.date", "payment.terms", "revisions.rounds", "signoff.approver"]);
  });
  it("leaves out what the client has settled", () => {
    expect(stuck("I need a website. The deadline is 20 January 2027. 50% upfront and 50% on delivery.")).toEqual(["revisions.rounds", "signoff.approver"]);
  });
  it("the deadline stops mattering once the work is delivered, and nothing matters once it is paid", () => {
    expect(stuck("I need a website.", "delivered")).not.toContain("deadline.date");
    expect(stuck("I need a website.", "paid")).toEqual([]);
  });
});

describe("a client we have no name for", () => {
  it("is not greeted by the label we give unsigned text", () => {
    const a = analyse("I need a website for my bakery.", { now: new Date(2026, 11, 27) });
    const text = (clientName: string) => draftMessage(a, { topic: "Payment", channel: "whatsapp", tone: "friendly", clientName }).text;
    expect(text("Pasted text")).toBe(text(""));
    expect(text("Rohan Mehta")).toContain("Rohan");
    expect(clientSpeaker(a.clean.speakers)).toBe("");
    expect(clientSpeaker(["Rohan", "Priya"])).toBe("Rohan");
  });
});

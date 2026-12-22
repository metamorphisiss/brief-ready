import { describe, expect, it } from "vitest";
import {
  analyse, analyseMany, buildBrief, briefToMarkdown, briefToText, checklistText, clean, formatValue,
  DEMO_FIRST_PASTE, DEMO_REPLY_PASTE, DEMO_ROLES, TBC,
} from "../src";

const NOW = new Date(Date.UTC(2025, 11, 13));
const roles = { ...DEMO_ROLES };
const meta = { projectName: "Rohan's Bakery", clientName: "Rohan Mehta", projectTypeLabel: "Informational website" };

describe("formatValue", () => {
  it.each([
    ["2026-01-15", "15 Jan 2026"],
    ["40000-50000 INR", "₹40,000–50,000"],
    ["500 USD", "$500"],
    ["5 pages", "5 pages"],
  ])("%s → %s", (v, want) => expect(formatValue(v)).toBe(want));
});

describe("brief", () => {
  const first = analyse(DEMO_FIRST_PASTE, { now: NOW, roles });
  const both = analyseMany([{ text: DEMO_FIRST_PASTE }, { text: DEMO_REPLY_PASTE }], { now: NOW, roles });
  const line = (b: ReturnType<typeof buildBrief>, sec: string, label: string) =>
    b.sections.find((s) => s.id === sec)!.lines.find((l) => l.label === label)!;

  it("fills in only what is confirmed; everything else says 'To be confirmed'", () => {
    const b = buildBrief(first, meta);
    expect(line(b, "pages", "Which pages").text).toBe("Pages: Home, Menu, About and Contact.");
    expect(line(b, "timeline", "Deadline").text).toBe(TBC);
    expect(line(b, "timeline", "Deadline").tbc).toBe(true);
    expect(line(b, "budget", "Budget").tbc).toBe(true);
    expect(line(b, "hosting", "Hosting").tbc).toBe(true);
  });
  it("after the reply the deadline and budget are filled in", () => {
    const b = buildBrief(both, meta);
    expect(line(b, "timeline", "Deadline").text).toBe("15 Jan 2026");
    expect(line(b, "budget", "Budget").text).toBe("₹40,000–50,000");
    expect(line(b, "budget", "Payment terms").tbc).toBe(true);
  });
  it("ruled-out points read 'Not needed' with the quote kept", () => {
    const a = analyse("No blog please.", { now: NOW });
    const b = buildBrief(a, meta);
    const l = b.sections.find((s) => s.id === "features")!.lines.find((x) => x.label === "Blog or news")!;
    expect(l.text).toBe("Not needed");
    expect(l.quote).toBe("No blog please.");
  });
  it("lists open questions, blocking points first", () => {
    const b = buildBrief(first, meta);
    const open = b.sections.find((s) => s.id === "open")!.lines;
    expect(open.length).toBeGreaterThan(3);
    expect(open[0].text.length).toBeGreaterThan(10);
  });
  it("exports text and Markdown, and a user override replaces the generated lines", () => {
    const b = buildBrief(both, meta, { timeline: "Go live 20 Jan (agreed on the phone)" });
    expect(briefToText(b)).toContain("TIMELINE\nGo live 20 Jan (agreed on the phone)");
    expect(briefToText(b)).not.toContain("15 Jan 2026");
    const md = briefToMarkdown(buildBrief(both, meta));
    expect(md).toContain("# Brief: Rohan's Bakery");
    expect(md).toContain("- **Deadline:** 15 Jan 2026 _(“We need it ASAP, festival season is coming.”)_".slice(0, 30));
    expect(md).toContain(TBC);
  });
  it("checklist ticks confirmed items and leaves the rest open", () => {
    const c = checklistText(both);
    expect(c).toMatch(/\[x\] Deadline: 15 Jan 2026/);
    expect(c).toMatch(/\[ \] Payment terms: To be confirmed/);
  });
});

describe("analyseMany and restoring dropped lines", () => {
  it("joins pastes, keeps offsets pointing into the joined original, and reads the reply", () => {
    const a = analyseMany([{ text: DEMO_FIRST_PASTE }, { text: DEMO_REPLY_PASTE }], { now: NOW, roles });
    expect(a.pastes.length).toBe(2);
    for (const m of a.clean.messages) expect(a.original.slice(m.source.start, m.source.end)).toBe(m.text);
    expect(a.evaluation.byId["deadline.date"].state).toBe("confirmed");
    expect(new Set(a.clean.messages.map((m) => m.id)).size).toBe(a.clean.messages.length);
  });
  it("a dropped chat line can be restored with its speaker", () => {
    const text = "12/01/2026, 10:00 - Rohan: Hi\n12/01/2026, 10:01 - Rohan: need a site";
    const c = clean(text);
    expect(c.dropped.length).toBe(1);
    expect(c.dropped[0].speaker).toBe("Rohan");
    const r = clean(text, { restore: [c.dropped[0].source.start] });
    expect(r.messages.map((m) => m.text)).toEqual(["Hi", "need a site"]);
    expect(r.dropped.length).toBe(0);
    expect(r.messages.map((m) => m.id)).toEqual(["m1", "m2"]);
  });
  it("restoring works through analyseMany (offsets are per paste)", () => {
    const text = "12/01/2026, 10:00 - Rohan: ok\n12/01/2026, 10:01 - Rohan: need a site";
    const first = analyseMany([{ text }]);
    const start = first.clean.dropped[0].source.start;
    const again = analyseMany([{ text, restore: [start] }]);
    expect(again.clean.messages.length).toBe(2);
  });
});

describe("regression: an email address is not a domain name", () => {
  it("the demo's first paste leaves the domain unsettled", () => {
    const a = analyse(DEMO_FIRST_PASTE, { now: NOW, roles });
    expect(a.evaluation.byId["hosting.domain"].state).toBe("missing");
  });
  it("a real domain the client names still counts", () => {
    const a = analyse("We already own rohansbakery.in for the site.", { now: NOW });
    expect(a.evaluation.byId["hosting.domain"].state).toBe("confirmed");
  });
  it("a subdomain inside an email address does not count either", () => {
    const a = analyse("Mail me at rohan@shop.example.com please.", { now: NOW });
    expect(a.evaluation.byId["hosting.domain"].state).not.toBe("confirmed");
  });
});

describe("regression: a reference site is not the client's domain; 'natural and calm' is a style hint", () => {
  const email = "We would like it to feel natural and calm, like greenleaf-studio.com. Budget is 80,000 rupees.";
  it("'like greenleaf-studio.com' does not settle the domain", () => {
    const a = analyse(email, { now: NOW });
    expect(a.evaluation.byId["hosting.domain"].state).toBe("missing");
  });
  it("'natural and calm' alone makes the look Unclear, not Missing, and flags both words as vague", () => {
    const a = analyse("We would like it to feel natural and calm.", { now: NOW });
    const n = a.evaluation.byId["look.style"];
    expect(n.state).toBe("unclear");
    expect(n.vagueHits.map((h) => h.term)).toEqual(expect.arrayContaining(["natural", "calm"]));
  });
  it("a reference site is a concrete look signal, so the look settles", () => {
    expect(analyse(email, { now: NOW }).evaluation.byId["look.style"].state).toBe("confirmed");
  });
  it("our own domain is still caught after 'we own' and 'our domain is'", () => {
    expect(analyse("Our domain is greenleaf-studio.com", { now: NOW }).evaluation.byId["hosting.domain"].state).toBe("confirmed");
  });
});

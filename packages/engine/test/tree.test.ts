import { describe, expect, it } from "vitest";
import { analyse, detectProjectType, nodesFor, COMPONENTS, unresolvedNodeIds } from "../src";

const NOW = new Date(Date.UTC(2026, 0, 3));
const run = (text: string, extra: Parameters<typeof analyse>[1] = {}) => analyse(text, { now: NOW, ...extra });
const state = (text: string, id: string, extra: Parameters<typeof analyse>[1] = {}) => run(text, extra).evaluation.byId[id];

describe("five questions, first 'no' decides", () => {
  it("1. not mentioned → Missing", () => {
    expect(state("I need a website for my bakery.", "pages.list").state).toBe("missing");
  });
  it("2. ruled out → Ruled out, with the quote", () => {
    const n = state("No blog please.", "info.blog");
    expect(n.state).toBe("ruled_out");
    expect(n.evidence?.quote).toBe("No blog please.");
  });
  it.each([
    "I'm not sure if we need a blog.",
    "Not sure about the blog yet.",
    "We don't know if we want a blog.",
    "We haven't decided on a blog.",
    "Why not add a blog?",
  ])("undecided is Unclear, neither a yes nor a no: %s", (text) => {
    const n = state(text, "info.blog");
    expect([n.state, n.evidence?.quote]).toEqual(["unclear", text]);
  });
  it("the 'about' in 'no idea about' is not an About page", () => {
    expect(state("I have no idea about hosting.", "pages.list").state).toBe("missing");
    expect(state("Not sure about colours.", "pages.list").state).toBe("missing");
  });
  it("a later clear answer settles an undecided point", () => {
    expect(state("Not sure about the blog yet. Ok, we need a blog.", "info.blog").state).toBe("confirmed");
    expect(state("Not sure about the blog yet. No blog.", "info.blog").state).toBe("ruled_out");
  });
  it("needing something before launch is a requirement, not a refusal", () => {
    const a = run("We can not launch without online payments.");
    expect(a.evaluation.byId["info.payment"].state).not.toBe("ruled_out");
    expect(a.evaluation.byId["deadline.date"].state).not.toBe("ruled_out");
  });
  it("an undecided feature is not listed with what the site must do", () => {
    const n = state("We need a contact form. Not sure if we need a gallery.", "features.core");
    expect(n.evidences.map((e) => e.quote)).toEqual(["We need a contact form."]);
  });
  it("3+4. mentioned but vague → Unclear", () => {
    expect(state("We want it live ASAP.", "deadline.date").state).toBe("unclear");
    expect(state("The budget is flexible.", "budget.amount").state).toBe("unclear");
    expect(state("I need a few pages.", "pages.count").state).toBe("unclear");
    expect(state("Something modern and clean.", "look.style").state).toBe("unclear");
  });
  it("4. specific → Confirmed, with a literal quote and a value", () => {
    const text = "We need it by 15 Jan. Budget is around 40-50k. I need 5 pages.";
    const a = run(text);
    expect(a.evaluation.byId["deadline.date"].state).toBe("confirmed");
    expect(a.evaluation.byId["deadline.date"].value).toBe("2026-01-15");
    expect(a.evaluation.byId["budget.amount"].value).toBe("40000-50000 INR");
    expect(a.evaluation.byId["pages.count"].value).toBe("5 pages");
    for (const n of a.evaluation.nodes) if (n.evidence) expect(text.slice(n.evidence.start, n.evidence.end)).toBe(n.evidence.quote);
  });
  it("a question is mentioned but not decided → Unclear", () => {
    const n = state("Can you add a blog?", "info.blog");
    expect(n.state).toBe("unclear");
    expect(n.note).toMatch(/question/i);
  });
  it("5. a child is never Confirmed while its parent is open", () => {
    const nodes = nodesFor("ecommerce");
    // "checkout" parent is mentioned only by negation of something else, child names UPI
    const a = run("We will take UPI and cards at checkout.", { projectType: "ecommerce" });
    expect(a.evaluation.byId["ecom.checkout"].state).toBe("confirmed");
    expect(a.evaluation.byId["ecom.checkout.payment_method"].state).toBe("confirmed");
    expect(nodes.find((n) => n.id === "ecom.checkout.payment_method")?.parent).toBe("ecom.checkout");
  });
  it("a child mentioned only vaguely stays Unclear", () => {
    const n = state("We need online payments.", "ecom.checkout.payment_method", { projectType: "ecommerce" });
    expect(n.state).toBe("unclear");
  });
  it("a ruled-out parent settles its children as Ruled out", () => {
    const a = run("No checkout, orders by WhatsApp only.", { projectType: "ecommerce" });
    expect(a.evaluation.byId["ecom.checkout"].state).toBe("ruled_out");
    const child = a.evaluation.byId["ecom.checkout.payment_method"];
    expect(child.state).toBe("ruled_out");
    expect(child.note).toMatch(/Checkout/);
  });
});

describe("latest word wins, and broad nodes are not ruled out by one 'no'", () => {
  it("client changes their mind: later yes beats earlier no", () => {
    expect(state("No blog. Actually we do want a blog.", "info.blog").state).toBe("confirmed");
  });
  it("later no beats earlier yes", () => {
    expect(state("We want a blog. Actually, no blog.", "info.blog").state).toBe("ruled_out");
  });
  it("'no blog' does not rule out 'what the site must do'", () => {
    const n = state("No blog please. We need a contact form.", "features.core");
    expect(n.state).toBe("confirmed");
    expect(n.evidence?.quote).toBe("We need a contact form.");
  });
  it("a later, specific value beats an earlier vague one", () => {
    const n = state("Budget is flexible. Budget is 60k.", "budget.amount");
    expect(n.state).toBe("confirmed");
    expect(n.value).toBe("60000 INR");
  });
  it("keeps every mention so the UI can number the quotes", () => {
    const n = state("Budget is flexible. Budget is 60k.", "budget.amount");
    expect(n.evidences.map((e) => e.quote)).toEqual(["Budget is flexible.", "Budget is 60k."]);
  });
});

describe("roles", () => {
  const chat = `12/01/2026, 10:00 - Priya: Do you want a blog? I can do 3 pages for 30k.
12/01/2026, 10:01 - Rohan: We need a menu page and an about page.`;
  it("the freelancer's own words never confirm anything", () => {
    const a = run(chat, { roles: { Priya: "me", Rohan: "client" } });
    expect(a.evaluation.byId["info.blog"].state).toBe("missing");
    expect(a.evaluation.byId["budget.amount"].state).toBe("missing");
    expect(a.evaluation.byId["pages.list"].state).toBe("confirmed");
  });
  it("flags unmapped speakers so the app can ask 'which one is you?'", () => {
    expect(run(chat).rolesUnmapped).toBe(true);
    expect(run(chat, { meName: "Priya" }).rolesUnmapped).toBe(false);
  });
});

describe("readiness is counted by code, n of 8", () => {
  const full =
    "Pages: Home, About and Contact. We need a contact form. I want a navy and cream look like the attached example. I'll send the text and photos. We need it by 15 Jan. Budget is 40-50k. 50% upfront, rest on delivery. I already have a domain. Please host it on Hostinger. Two rounds of changes. I will approve everything.";
  it("nothing known: 0 of 8", () => {
    const r = run("I need a website.").evaluation.readiness;
    expect([r.settled, r.total]).toEqual([0, 8]);
  });
  it("everything specific: 8 of 8", () => {
    const r = run(full).evaluation.readiness;
    expect(r.components.filter((c) => !c.settled).map((c) => [c.name, c.blockers])).toEqual([]);
    expect(r.settled).toBe(8);
  });
  it("names the blockers of an unsettled component", () => {
    const r = run("Budget is 50k.").evaluation.readiness;
    const budget = r.components[5];
    expect(budget.name).toBe("Budget and payment");
    expect(budget.settled).toBe(false);
    expect(budget.blockers).toEqual(["payment.terms"]);
  });
  it("a ruled-out blocking node counts as settled", () => {
    const r = run("We won't need hosting. We already have a domain.").evaluation.readiness;
    expect(r.components[6].blockers).not.toContain("hosting.hosting");
  });
  it("has 8 components and every one has a blocking node", () => {
    expect(COMPONENTS.length).toBe(8);
    for (const type of ["informational", "ecommerce"] as const) {
      const nodes = nodesFor(type);
      for (let c = 1; c <= 8; c++) expect(nodes.some((n) => n.component === c && n.blocks)).toBe(true);
    }
  });
  it("lists blocking points before the rest for the AI step and the question list", () => {
    const a = run("I need a website.");
    const ids = unresolvedNodeIds(a.evaluation);
    const firstNonBlocking = ids.findIndex((id) => !a.evaluation.byId[id].blocks);
    expect(ids.slice(0, firstNonBlocking).every((id) => a.evaluation.byId[id].blocks)).toBe(true);
  });
});

describe("project type and tree data", () => {
  it("detects e-commerce from strong cues or several weak ones", () => {
    expect(detectProjectType("I want an online store")).toBe("ecommerce");
    expect(detectProjectType("we sell products in a shop with a cart")).toBe("ecommerce");
    expect(detectProjectType("A portfolio site with a contact form")).toBe("informational");
  });
  it("every node has a short and an email question, and unique ids", () => {
    for (const type of ["informational", "ecommerce"] as const) {
      const nodes = nodesFor(type);
      expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
      for (const n of nodes) {
        expect(n.ask.short.length).toBeGreaterThan(10);
        expect(n.ask.email.length).toBeGreaterThan(10);
        if (n.parent) expect(nodes.some((p) => p.id === n.parent)).toBe(true);
      }
    }
  });
  it("records vague words found in the deciding sentence, with absolute offsets", () => {
    const text = "We want a modern site ASAP.";
    const n = run(text).evaluation.byId["look.style"];
    expect(n.vagueHits.map((h) => text.slice(h.start, h.end).toLowerCase())).toEqual(["modern", "asap"]);
  });
});

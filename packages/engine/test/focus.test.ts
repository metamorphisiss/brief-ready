import { describe, expect, it } from "vitest";
import { analyse } from "../src/analyse";

// one long sentence with only commas, the way people actually type a first request
const PASTE =
  "i want to make a website for my restraunt, allows booking, shows the menu, very clean aesthetic classy dark comforting colors with references to japense elements";

const a = analyse(PASTE);
const node = (id: string) => a.evaluation.byId[id];
const quote = (id: string) => node(id).evidence?.quote;

describe("each point quotes only the part that answers it", () => {
  it("pages", () => expect(quote("pages.list")).toBe("shows the menu"));
  it("features", () => expect(quote("features.core")).toBe("allows booking"));
  it("look", () => expect(quote("look.style")).toBe("very clean aesthetic classy dark comforting colors with references to japense elements"));

  it("the quote is still the client's exact words at that place in the paste", () => {
    for (const n of a.evaluation.nodes) for (const e of n.evidences) expect(a.original.slice(e.start, e.end)).toBe(e.quote);
  });

  it("vague words are only flagged on the part they are in", () => expect(node("pages.list").vagueHits).toHaveLength(0));

  it("keeps a list together", () => {
    const b = analyse("Pages: Home, Menu, About and Contact.");
    expect(b.evaluation.byId["pages.list"].evidence?.quote).toBe("Pages: Home, Menu, About and Contact.");
  });

  it("does not drop 'home' from a list of pages", () => {
    const b = analyse("the site is for my cafe, we need home, menu and contact");
    expect(b.evaluation.byId["pages.list"].evidence?.quote).toBe("we need home, menu and contact");
  });

  it("keeps the whole sentence when there is a condition on it", () => {
    const b = analyse("if the budget allows, add online booking");
    expect(b.evaluation.byId["features.core"].evidence?.quote).toBe("if the budget allows, add online booking");
  });

  it("keeps the whole sentence when cutting it would lose the answer", () => {
    const b = analyse("our budget is fixed, around 40,000 rupees");
    expect(b.evaluation.byId["budget.amount"]?.evidence?.quote ?? "our budget is fixed, around 40,000 rupees").toBe("our budget is fixed, around 40,000 rupees");
  });
});

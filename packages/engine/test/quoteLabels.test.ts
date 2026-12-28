import { describe, expect, it } from "vitest";
import { analyse, buildQuote, DEFAULT_QUOTE_SETTINGS, DEMO_FIRST_PASTE, quoteToText } from "../src";

const quote = (text: string) => buildQuote(analyse(text).evaluation, { settings: DEFAULT_QUOTE_SETTINGS });
const core = (text: string) => quote(text).lines.find((l) => l.id === "features.core")?.label;

describe("a quote names the features the client asked for", () => {
  it("names online ordering in the bakery demo", () => {
    expect(core(DEMO_FIRST_PASTE)).toBe("Online ordering");
  });

  it.each([
    ["People should be able to book a table and search the menu.", "Online booking, search"],
    ["We need a gallery on the site.", "Gallery"],
    ["Visitors should be able to download the brochure.", "Uploads and downloads"],
  ])("%s", (text, label) => expect(core(text)).toBe(label));

  it("leaves out what the client turned down in the same sentence", () => {
    expect(core("We need online booking on the site but no gallery.")).toBe("Online booking");
  });

  it("does not repeat a feature that has a line of its own", () => {
    const q = quote("We need a contact form. People should be able to book a table.");
    expect(q.lines.map((l) => l.label)).toContain("Forms");
    expect(core("We need a contact form. People should be able to book a table.")).toBe("Online booking");
  });

  it("does not name a feature that is also listed as not included", () => {
    const q = quote("Customers should be able to order online. We also need home delivery.");
    expect(q.notIncluded.map((x) => x.label)).toContain("Home delivery");
    expect(q.lines.find((l) => l.id === "features.core")?.label).toBe("Online ordering");
  });

  it("falls back to a plain name when every feature has a line of its own", () => {
    // delivery is still to be settled, so nothing on the quote covers it yet
    expect(core("We need home delivery.")).toBe("Site features");
  });

  it("stays short enough for the AI request, which takes 120 characters", () => {
    const label = core("The site needs booking, online ordering, search, a calendar, a gallery, reviews, a dashboard and a newsletter.")!;
    expect(label).toMatch(/ and more$/);
    expect(label.length).toBeLessThanOrEqual(120);
  });

  it("never shows the client the checklist wording", () => {
    for (const text of [DEMO_FIRST_PASTE, "We need a contact form.", "Can customers book online?"]) {
      expect(quoteToText(quote(text), { projectName: "Site" })).not.toContain("What the site must do");
    }
  });
});

describe("a feature with a line of its own is charged once", () => {
  const labels = (text: string) => quote(text).lines.map((l) => l.label);

  it.each([
    ["We need a contact form.", ["Forms"]],
    ["We need an enquiry form on the site.", ["Forms"]],
    ["Customers should be able to pay online by UPI.", ["Payment options"]],
    ["Users need a login with OTP.", ["Accounts and login"]],
    ["We need home delivery within 5 km.", ["Home delivery"]],
    ["Show a map on the site.", ["Location and map"]],
    ["We need a contact form. We need home delivery within 5 km.", ["Home delivery", "Forms"]],
  ])("%s", (text, want) => {
    expect(labels(text)).toEqual(want);
  });

  it("still charges for a feature asked for beside the form", () => {
    expect(labels("We need a contact form and live chat on the website.")).toEqual(["Chat and messages", "Forms"]);
    expect(labels("We need a contact form. We want a gallery on the site.")).toEqual(["Gallery", "Forms"]);
  });

  it("still charges for online ordering beside the payment options", () => {
    expect(labels(DEMO_FIRST_PASTE)).toEqual(["4 pages", "Online ordering", "Payment options"]);
  });

  it("keeps the general line when forms are not priced", () => {
    const q = buildQuote(analyse("We need a contact form.").evaluation, { settings: DEFAULT_QUOTE_SETTINGS, hoursOverride: { "info.forms": 0 } });
    expect(q.lines.map((l) => l.id)).toEqual(["features.core"]);
  });
});

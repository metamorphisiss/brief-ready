import { describe, expect, it } from "vitest";
import { clean, detectSourceType, needsRoleMapping } from "../src";
import { FIXTURES } from "./fixtures";

describe("cleaning fixtures (12)", () => {
  it.each(FIXTURES)("$name", (f) => {
    const r = clean(f.input);
    expect(r.messages.map((m) => ({ speaker: m.speaker, text: m.text }))).toEqual(f.expect);
    if (f.dropped !== undefined) expect(r.dropped.length).toBe(f.dropped);
    if (f.dateOrder) expect(r.dateOrder).toBe(f.dateOrder);
  });

  it("every message text is an exact slice of the original (so highlights map to untouched text)", () => {
    for (const f of FIXTURES) {
      const r = clean(f.input);
      for (const m of r.messages) expect(f.input.slice(m.source.start, m.source.end)).toBe(m.text);
    }
  });

  it("every dropped line is also an exact slice of the original", () => {
    for (const f of FIXTURES) {
      const r = clean(f.input);
      for (const d of r.dropped) expect(f.input.slice(d.source.start, d.source.end)).toBe(d.text);
    }
  });
});

describe("source detection and roles", () => {
  it("detects WhatsApp, email and plain", () => {
    expect(detectSourceType(FIXTURES[0].input)).toBe("whatsapp");
    expect(detectSourceType(FIXTURES[6].input)).toBe("email");
    expect(detectSourceType(FIXTURES[10].input)).toBe("plain");
  });
  it("guesses DD/MM and says it guessed when the dates are ambiguous", () => {
    const r = clean("[03/04/2026, 10:00:00] A: need a site\n[03/04/2026, 10:01:00] A: by june");
    expect(r.dateOrder).toBe("DMY");
    expect(r.dateOrderGuessed).toBe(true);
    expect(r.messages[0].timestamp).toBe("2026-04-03T10:00");
  });
  it("infers MM/DD when a value is above 12 in the second slot", () => {
    const r = clean("1/13/26, 2:40 PM - Sam: hello world site\n1/14/26, 2:41 PM - Sam: need five pages");
    expect(r.dateOrder).toBe("MDY");
    expect(r.dateOrderGuessed).toBe(false);
    expect(r.messages[0].timestamp).toBe("2026-01-13T14:40");
  });
  it("applies a role map and meName", () => {
    const text = "12/01/2026, 10:15 - Rohan: need a site\n12/01/2026, 10:16 - Priya: which pages?";
    expect(clean(text, { roles: { Rohan: "client", Priya: "me" } }).messages.map((m) => m.role)).toEqual(["client", "me"]);
    expect(clean(text, { meName: "priya" }).messages.map((m) => m.role)).toEqual(["unknown", "me"]);
  });
  it("asks for role mapping only when nobody is mapped", () => {
    const text = "12/01/2026, 10:15 - Rohan: need a site\n12/01/2026, 10:16 - Priya: which pages?";
    expect(needsRoleMapping(clean(text))).toBe(true);
    expect(needsRoleMapping(clean(text, { meName: "Priya" }))).toBe(false);
  });
  it("notes are the freelancer's own words", () => {
    const r = clean("call notes: wants a shop", { sourceType: "notes" });
    expect(r.messages[0].role).toBe("me");
  });
  it("empty paste gives no messages", () => {
    expect(clean("   \n  ").messages).toEqual([]);
  });
});

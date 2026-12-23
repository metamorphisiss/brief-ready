/** The brief says each thing once: pages and features sit together as the deliverables. */
import { describe, expect, it } from "vitest";
import { analyseMany } from "../src/analyse";
import { briefToMarkdown, briefToText, buildBrief } from "../src/brief";

const FIRST = "i want to make a website for my restraunt, allows booking, shows the menu";
const SECOND = "i also want it to allow someone to make a reservation";

const a = analyseMany([{ text: FIRST }, { text: SECOND }]);
const meta = { projectName: "Restaurant" };
const count = (text: string, part: string) => text.split(part).length - 1;

describe("brief layout", () => {
  const b = buildBrief(a, meta);
  const section = (id: string) => b.sections.find((s) => s.id === id);

  it("groups pages and features under Deliverables instead of repeating them", () => {
    expect(section("pages")?.group).toBe("Deliverables");
    expect(section("features")?.group).toBe("Deliverables");
    expect(section("deliverables")).toBeUndefined();
  });

  it("keeps several requests apart so they can be listed", () => {
    const line = section("features")!.lines.find((l) => l.nodeId === "features.core")!;
    expect(line.items).toEqual(["allows booking", SECOND]);
    expect(section("pages")!.lines[0].items).toBeUndefined();
  });

  it("copies each sentence once, under one Deliverables heading", () => {
    const text = briefToText(b);
    expect(count(text, SECOND)).toBe(1);
    expect(count(text, "DELIVERABLES")).toBe(1);
    expect(text).toContain("DELIVERABLES\nPAGES\n");
    const md = briefToMarkdown(b);
    expect(count(md, "## Deliverables")).toBe(1);
    expect(md).toContain("### Features");
  });

  it("keeps a Deliverables section the user had rewritten themselves", () => {
    const text = briefToText(buildBrief(a, meta, { deliverables: "Menu page and table booking" }));
    expect(text).toContain("Menu page and table booking");
  });
});

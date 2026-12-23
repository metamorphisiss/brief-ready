import { describe, expect, it } from "vitest";
import { analyse, analyseMany } from "../src/analyse";
import { buildBrief, briefToText } from "../src/brief";

const FIRST = "i want to make a website for my restraunt, allows booking, shows the menu, very clean aesthetic classy dark comforting colors with references to japense elements";
const SECOND = "i also want it to allow someone to make a reservation";
const THIRD = "it should also allow someone to book for home delivery";

const a = analyseMany([{ text: FIRST }, { text: SECOND }, { text: THIRD }]);
const node = (x: typeof a, id: string) => x.evaluation.byId[id];
const quotes = (id: string) => node(a, id).evidences.map((e) => e.quote);

describe("bookings and delivery are read as features", () => {
  it("counts a reservation and a delivery booking", () => {
    expect(quotes("features.core")).toEqual(["allows booking", SECOND, THIRD]);
  });

  it("lists every feature asked for, not only the last one", () => {
    const text = briefToText(buildBrief(a, { projectName: "Restaurant" }));
    expect(text).toContain(`What the site must do: allows booking; ${SECOND}; ${THIRD}`);
  });

  it("does not take a bookshop for a booking", () => {
    expect(node(analyse("i run a book shop and want a website"), "features.core").state).toBe("missing");
  });
});

describe("taking orders raises what has to be decided", () => {
  it("adds home delivery and payment options as unconfirmed, with the client's words", () => {
    for (const id of ["info.delivery", "info.payment"]) {
      expect(node(a, id).state).toBe("unclear");
      expect(node(a, id).evidence?.quote).toBe(THIRD);
    }
  });

  it("asks about them", () => {
    const text = briefToText(buildBrief(a, { projectName: "Restaurant" }));
    expect(text).toContain("Payment options: To be confirmed");
    expect(text).toContain("Home delivery: To be confirmed");
  });

  it("leaves a site with no orders alone", () => {
    const b = analyse(FIRST);
    expect(node(b, "info.payment")).toBeUndefined();
    expect(node(b, "info.delivery")).toBeUndefined();
  });

  it("settles payment once the client names how people pay", () => {
    const b = analyse("we want home delivery. customers pay by UPI or cash on delivery");
    expect(node(b, "info.payment").state).toBe("confirmed");
  });

  it("does not take the customers' cash on delivery for the freelancer's payment terms", () => {
    const b = analyse("we want home delivery. customers pay by UPI or cash on delivery");
    expect(node(b, "payment.terms").state).toBe("missing");
  });

  it("raises nothing when delivery is turned down", () => {
    const b = analyse("no home delivery please, just a menu page");
    expect(node(b, "info.payment")).toBeUndefined();
  });
});

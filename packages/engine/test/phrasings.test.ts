/**
 * How clients really say things. If the app misses something a person would understand at once,
 * add the sentence here first, then teach the words in src/tree/words.
 */
import { describe, expect, it } from "vitest";
import { analyse } from "../src/analyse";
import { detectProjectType } from "../src/tree/evaluate";

/** point id → sentences that must be picked up for it. */
const HEARD: Record<string, string[]> = {
  "pages.list": [
    "we need a home page and a contact page",
    "there should be a section about our story",
    "add a page for our rooms",
    "a page showing our price list",
    "we want an our team page",
    "put the menu card on the website",
    "a page for our work so far",
    "we need a faq section",
  ],
  "features.core": [
    "people should be able to reserve a table",
    "patients can fix an appointment from the site",
    "customers should order from the website",
    "i want visitors to send me enquiries",
    "students should be able to register for classes",
    "clients can schedule a session",
    "people can buy gift cards",
    "visitors should be able to donate",
    "members need to log in",
    "there should be a way to search for rooms",
    "let people message us on whatsapp",
    "guests can check room availability",
    "users can upload their documents",
    "customers can track their order",
    "we want to collect emails for our newsletter",
    "table book kar sake aisa hona chahiye",
    "log order kar sake online",
  ],
  "info.booking": [
    "allows booking",
    "i also want it to allow someone to make a reservation",
    "patients can fix an appointment from the site",
    "clients can schedule a session",
    "we take table bookings",
    "guests should be able to book a room",
  ],
  "info.delivery": [
    "we do home delivery",
    "it should also allow someone to book for home delivery",
    "we deliver to customers within the city",
    "people can get food delivered",
    "we also want takeaway orders",
    "ghar pe delivery bhi karni hai",
  ],
  "info.payment": [
    "customers should pay online",
    "we want to accept payments on the site",
    "visitors should be able to donate",
    "people can buy gift cards",
    "students will pay fees online",
    "we take advance from customers while booking online",
    "we do home delivery",
  ],
  "info.accounts": [
    "members need to log in",
    "each student gets their own account",
    "customers should be able to sign up",
    "we need a members only area",
  ],
  "features.edit": [
    "i want to change the prices myself",
    "my staff should be able to update it",
    "i should be able to add new photos later",
    "we need an admin panel",
  ],
  "look.style": [
    "make it look aesthetic",
    "very classy and comforting",
    "dark colours please",
    "something japanese inspired",
    "it should feel luxurious",
    "keep it simple and sober",
    "i like pastel shades",
    "the design should be attractive",
    "something eye catching",
    "rang halke rakhna",
  ],
  "look.logo": ["we already have a logo", "can you design a logo for us", "i will send our brand kit"],
  "content.text": [
    "i will write the content",
    "you will have to write about each dish",
    "we have the menu details ready",
    "can you do the writing",
  ],
  "content.images": [
    "i will send the pictures",
    "we have photos of the food",
    "you can use stock images",
    "we need a photographer to shoot the place",
  ],
  "deadline.date": [
    "we need it by 15 january",
    "it has to be ready before diwali",
    "we open on 1st march",
    "can you finish in two weeks",
    "jaldi chahiye",
    "no rush but by next month",
  ],
  "budget.amount": [
    "our budget is 40000",
    "i can spend around 25k",
    "what will this cost",
    "keep it under 30,000 rupees",
    "20 hazaar tak de sakte hain",
    "how much do you charge",
  ],
  "payment.terms": [
    "i will pay half now and half later",
    "50% advance is fine",
    "can we pay in two parts",
    "full payment after it is done",
  ],
  "hosting.domain": [
    "we already own the domain",
    "our web address should be sakura.in",
    "please buy the domain for us",
    "we don't have a website name yet",
  ],
  "hosting.hosting": ["we have hostinger", "you handle the hosting", "where will the website be hosted"],
  "revisions.rounds": ["i want two rounds of changes", "we might change things a few times", "unlimited revisions please"],
  "signoff.approver": [
    "my father will approve it",
    "i will take the final call",
    "my partner also has to agree",
    "the owner decides",
  ],
  "info.forms": ["put a contact form", "an enquiry form would help"],
  "info.maps": ["show where we are located", "add our address and timings", "people should find us on google maps"],
  "info.social": ["link our instagram", "show our facebook page"],
  "info.languages": ["we want it in hindi and english", "add gujarati too"],
  "info.seo": ["people should find us on google", "we want to rank on google"],
  "info.blog": ["we will post recipes every week", "add a blog"],
};

/** Sentences that must NOT raise the point. */
const NOT_HEARD: [string, string][] = [
  ["i run a book shop and want a website", "features.core"],
  ["i run a book shop and want a website", "info.booking"],
  ["we will deliver the logo by friday", "info.delivery"],
  ["when will you deliver the project", "info.delivery"],
  ["no home delivery please", "info.payment"],
  ["i will pay half now and half later", "info.payment"],
  ["50% advance is fine", "info.payment"],
  ["our account manager is Priya", "info.accounts"],
  ["we need it in order to grow", "features.core"],
  ["we don't need online booking", "info.booking"],
  ["keep it under 30,000 rupees", "look.style"],
];

/** Sentences that must be read as a settled answer, not just a mention. */
const ANSWERED: [string, string][] = [
  ["we have hostinger", "hosting.hosting"],
  ["our budget is 40000", "budget.amount"],
  ["20 hazaar tak de sakte hain", "budget.amount"],
  ["50% advance is fine", "payment.terms"],
  ["i will pay half now and half later", "payment.terms"],
  ["we need it by 15 january", "deadline.date"],
  ["i want two rounds of changes", "revisions.rounds"],
  ["i will send the pictures", "content.images"],
  ["my father will approve it", "signoff.approver"],
  ["dark colours please", "look.style"],
];

const read = (text: string) => analyse(text, { now: new Date("2026-12-01T00:00:00Z") }).evaluation.byId;

describe("picks up what a person would", () => {
  for (const [id, sentences] of Object.entries(HEARD)) {
    it.each(sentences)(`${id}: "%s"`, (s) => {
      const state = read(s)[id]?.state;
      expect(state !== undefined && state !== "missing", `"${s}" → ${id} is ${state ?? "absent"}`).toBe(true);
    });
  }
});

describe("does not jump to conclusions", () => {
  it.each(NOT_HEARD)('"%s" is not about %s', (s, id) => {
    const state = read(s)[id]?.state;
    expect(state === undefined || state === "missing" || state === "ruled_out").toBe(true);
  });
});

describe("takes a clear answer as settled", () => {
  it.each(ANSWERED)('"%s" settles %s', (s, id) => {
    expect(read(s)[id]?.state).toBe("confirmed");
  });
});

describe("tells a shop from a brochure site", () => {
  it.each(["i want to sell my candles online", "customers should be able to buy my jewellery from the website", "we need an online store"])('"%s" is a shop', (s) => {
    expect(detectProjectType(s)).toBe("ecommerce");
  });
  it.each(["i want a website for my restaurant with a menu", "a portfolio for my photography"])('"%s" is not', (s) => {
    expect(detectProjectType(s)).toBe("informational");
  });
});

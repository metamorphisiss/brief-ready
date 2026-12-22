import { describe, expect, it } from "vitest";
import {
  analyse, analyseMany, draftMessage, mailtoLink, MAILTO_LIMIT, MAX_QUESTIONS, openQuestions, parseContact, topicCounts,
  whatsappLink, TOPICS, DEMO_FIRST_PASTE, DEMO_REPLY_PASTE, DEMO_ROLES, type Channel, type Topic,
} from "../src";

const NOW = new Date(Date.UTC(2025, 11, 13));
const roles = { ...DEMO_ROLES };
const first = analyse(DEMO_FIRST_PASTE, { now: NOW, roles });
const both = analyseMany([{ text: DEMO_FIRST_PASTE }, { text: DEMO_REPLY_PASTE }], { now: NOW, roles });
const base = { clientName: "Rohan Mehta", myName: "Priya", projectName: "Rohan's Bakery" };

describe("limits per message", () => {
  const channels: Channel[] = ["whatsapp", "slack", "email"];
  const sets = {
    bakery: first,
    store: analyse("We need an online store with about 40 products. Pay by card. Make it modern.", { now: NOW }),
    empty: analyse("Hi, I need a website.", { now: NOW }),
  };
  for (const [name, a] of Object.entries(sets)) {
    for (const ch of channels) {
      it(`${name} · ${ch}: no topic ever gets more than ${MAX_QUESTIONS[ch]} questions`, () => {
        for (const topic of TOPICS) {
          for (let page = 0; page < 6; page++) {
            const d = draftMessage(a, { ...base, topic, channel: ch, page });
            expect(d.nodeIds.length).toBeLessThanOrEqual(MAX_QUESTIONS[ch]);
            expect(d.text.split("\n").filter((l) => /^\d+\. /.test(l)).length).toBe(d.nodeIds.length);
          }
        }
      });
    }
  }
  it("overflow carries to the next message and the pages together cover every open question once", () => {
    for (const topic of ["Features", "Payment", "Look", "Assets", "Hosting", "Deadline"] as Topic[]) {
      const all = openQuestions(sets.empty, topic).map((n) => n.id);
      const seen: string[] = [];
      for (let page = 0; page < 8; page++) {
        const d = draftMessage(sets.empty, { ...base, topic, channel: "whatsapp", page });
        seen.push(...d.nodeIds);
        if (page === 0 && all.length > 3) expect(d.remaining).toBe(all.length - 3);
      }
      expect(seen).toEqual(all);
    }
  });
});

describe("demo: Payment", () => {
  it("WhatsApp has at most 3 questions and the email at most 5", () => {
    expect(draftMessage(first, { ...base, topic: "Payment", channel: "whatsapp" }).nodeIds.length).toBeLessThanOrEqual(3);
    expect(draftMessage(first, { ...base, topic: "Payment", channel: "email" }).nodeIds.length).toBeLessThanOrEqual(5);
  });
  it("asks the blocking budget and payment-terms questions, in that order", () => {
    const d = draftMessage(first, { ...base, topic: "Payment", channel: "whatsapp" });
    expect(d.nodeIds.slice(0, 2)).toEqual(["budget.amount", "payment.terms"]);
  });
  it("friendly WhatsApp draft: first name, what was understood, numbered questions", () => {
    const d = draftMessage(both, { ...base, topic: "Payment", channel: "whatsapp" });
    expect(d.text.startsWith("Hi Rohan!")).toBe(true);
    expect(d.text).toContain("budget ₹40,000–50,000");
    expect(d.text).toMatch(/\n1\. /);
    expect(d.text).not.toContain("budget.amount");
  });
  it("a vague answer is turned into a quick-choice question", () => {
    const d = draftMessage(first, { ...base, topic: "Look", channel: "whatsapp" });
    expect(d.text).toMatch(/Modern like: A\)/);
  });
});

describe("tone, channel and reply-by", () => {
  it("formal email has a subject, a formal salutation, a sign-off and the reply-by line", () => {
    const d = draftMessage(first, { ...base, topic: "Deadline", channel: "email", tone: "formal", replyBy: "Friday 19 Dec" });
    expect(d.subject).toBe("Rohan's Bakery: a few questions on deadline");
    expect(d.text.startsWith("Dear Rohan,")).toBe(true);
    expect(d.text).toContain("Friday 19 Dec");
    expect(d.text.trim().endsWith("Kind regards,\nPriya")).toBe(true);
  });
  it("chat messages have no subject and no sign-off block", () => {
    const d = draftMessage(first, { ...base, topic: "Deadline", channel: "slack" });
    expect(d.subject).toBeUndefined();
    expect(d.text).not.toContain("Thanks,\nPriya");
  });
  it("a topic with nothing open says so instead of sending an empty message", () => {
    const done = analyse("Pay 50% upfront. Budget is ₹50,000. No hosting needed.", { now: NOW });
    const d = draftMessage(done, { ...base, topic: "Hosting", channel: "whatsapp", page: 9 });
    expect(d.empty).toBe(true);
    expect(d.text).toBe("");
  });
  it("never asks about a child whose parent was ruled out", () => {
    const a = analyse("No blog please.", { now: NOW });
    for (const n of openQuestions(a, "Features")) {
      if (n.parent) expect(a.evaluation.byId[n.parent].state).not.toBe("ruled_out");
    }
  });
});

describe("Meet", () => {
  it("uses the two slots the user typed", () => {
    const d = draftMessage(first, { ...base, topic: "Meet", channel: "whatsapp", slots: ["Tue 5 pm", "Thu 11 am"] });
    expect(d.text).toContain("Would a 15-minute call on Tue 5 pm or Thu 11 am work for you?");
  });
  it("works with one slot or none", () => {
    expect(draftMessage(first, { ...base, topic: "Meet", channel: "whatsapp", slots: ["Tue 5 pm", ""] }).text).toContain("on Tue 5 pm work");
    expect(draftMessage(first, { ...base, topic: "Meet", channel: "whatsapp" }).text).toContain("this week");
  });
});

describe("topic counts", () => {
  it("counts open questions per topic", () => {
    const c = topicCounts(first);
    expect(c.Payment).toBeGreaterThanOrEqual(2);
    expect(c.Deadline).toBeGreaterThanOrEqual(1);
  });
});

describe("contact and links", () => {
  it("parses an email and an Indian phone number from free text", () => {
    expect(parseContact("rohan@rohansbakery.in")).toEqual({ email: "rohan@rohansbakery.in", phone: undefined });
    expect(parseContact("98765 43210").phone).toBe("919876543210");
    expect(parseContact("+44 7700 900123 / sam@x.co").phone).toBe("447700900123");
    expect(parseContact("sam@x.co · 098765 43210")).toEqual({ email: "sam@x.co", phone: "919876543210" });
    expect(parseContact("")).toEqual({ email: undefined, phone: undefined });
  });
  it("WhatsApp link: encoded text; none without a phone", () => {
    const text = "Hi Rohan!\n1. Budget? (₹ & more)";
    const link = whatsappLink("919876543210", text)!;
    expect(link.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(decodeURIComponent(link.split("?text=")[1])).toBe(text);
    expect(whatsappLink(undefined, text)).toBeNull();
  });
  it("mailto: encoded subject and body; truncated with a flag when long; none without an address", () => {
    const m = mailtoLink("a@b.co", "Hello there", "Body & more")!;
    expect(m.href).toBe("mailto:a@b.co?subject=Hello%20there&body=Body%20%26%20more");
    expect(m.truncated).toBe(false);
    const long = mailtoLink("a@b.co", "s", "word ".repeat(1000))!;
    expect(long.truncated).toBe(true);
    expect(decodeURIComponent(long.href.split("&body=")[1]).length).toBeLessThanOrEqual(MAILTO_LIMIT + 1);
    expect(mailtoLink(undefined, "s", "b")).toBeNull();
  });
});

describe("sign-off", () => {
  it("a friendly email does not end 'Thanks a lot!' then 'Thanks,'", () => {
    const d = draftMessage(first, { ...base, topic: "Payment", channel: "email" });
    expect(d.text).toContain("Thanks a lot!\n\nBest,\nPriya");
  });
});

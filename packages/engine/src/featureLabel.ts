import { mentionsPlainly, type Evaluation } from "./tree/evaluate";
import type { TreeNode } from "./tree/types";
import { ACCOUNTS, BOOKING, CHAT, DELIVERY, ENQUIRY, FILES, ORDERING, PAYING, UPDATES } from "./tree/words/features";
import type { Words } from "./tree/words/types";

/** What a client reads on a quote for "What the site must do", which is our checklist's wording and not theirs. */
const PLAIN = "Site features";

/** More names than this and the label no longer fits: the AI requests take 120 characters. */
const MAX_NAMES = 4;

interface Named {
  name: string;
  node: TreeNode;
  /** Points that show up on the quote under a name of their own. */
  own: string[];
}

const named = (name: string, words: Words, own: string[] = []): Named => ({
  name,
  own,
  node: {
    id: `name.${name}`, label: name, component: 2, topic: "Features", blocks: false, specific: "mention",
    keywords: words.words, patterns: words.patterns, loose: words.loose, ask: { short: "", email: "" },
  },
});

// fixed names, never the client's sentence: that could carry a person's name into the quote or an AI request
const FEATURES: Named[] = [
  named("Online booking", BOOKING),
  named("Online ordering", ORDERING),
  named("Home delivery", DELIVERY, ["info.delivery", "ecom.shipping"]),
  named("Online payments", PAYING, ["info.payment", "ecom.checkout", "ecom.checkout.payment_method"]),
  named("Enquiries", ENQUIRY, ["info.forms"]),
  named("Chat and messages", CHAT),
  named("Accounts and login", ACCOUNTS, ["info.accounts", "ecom.accounts"]),
  named("Search", { words: ["search", "filter", "shortlist"] }),
  named("Calendar", { words: ["calendar"] }),
  named("Map", { words: ["map"] }, ["info.maps"]),
  named("Gallery", { words: ["gallery"] }),
  named("Reviews", { words: ["reviews", "ratings"] }, ["info.testimonials"]),
  named("Dashboard", { words: ["dashboard", "cms"] }, ["ecom.admin"]),
  named("Uploads and downloads", FILES),
  named("Newsletter sign-up", UPDATES),
];

const coreQuotes = (ev: Evaluation) => ev.byId["features.core"]?.evidences.map((e) => e.quote) ?? [];

/** Everything the client asked for already has a priced line of its own, so "What the site must do" would charge for it twice. */
export function chargedElsewhere(ev: Evaluation, priced: (id: string) => boolean): boolean {
  const quotes = coreQuotes(ev);
  // a quote that names nothing we know may ask for something no other line covers
  return quotes.length > 0 && quotes.every((q) => {
    const asked = FEATURES.filter((f) => mentionsPlainly(f.node, q));
    return asked.length > 0 && asked.every((f) => f.own.some(priced));
  });
}

/** Names the features the client asked for, leaving out any that has its own place on the quote. */
export function featureLabel(ev: Evaluation): string {
  const quotes = coreQuotes(ev);
  const has = (id: string) => (ev.byId[id]?.state ?? "missing") !== "missing";
  const names = FEATURES.filter((f) => !f.own.some(has) && quotes.some((q) => mentionsPlainly(f.node, q))).map((f) => f.name);
  if (!names.length) return PLAIN;
  const list = names.slice(0, MAX_NAMES).join(", ");
  return list.charAt(0) + list.slice(1).toLowerCase() + (names.length > MAX_NAMES ? " and more" : "");
}

/** The client's budget and how they pay you. Amounts are read by rules/amounts.ts. */
import { mentions } from "./context";
import { whole, type Words } from "./types";

export const BUDGET: Words = {
  loose: [{ words: "costs?|charges?|rates?|quotes?|prices?", when: mentions(/\b(?:you|your|yours|budget|project|web ?site|site|this|it)\b/i) }],
  words: ["budget", "cost", "quote", "rate", "charge", "pay you", "spend", "afford", "your fee", "your fees"],
  patterns: [
    // "the price", not "a price list" or "the prices on my menu"
    whole("price") + "(?!\\s*list)",
    whole("(?:under|below|within|max(?:imum)?|around)\\s+(?:(?:rs\\.?|inr|₹)\\s*)?\\d[\\d,]*\\s*(?:k|rupees|rs|inr|lakhs?|thousand|hazaa?r)"),
    whole("\\d[\\d,]*\\s*(?:hazaa?r|lakhs?)"),
  ],
};

export const TERMS: Words = {
  words: ["deposit", "advance", "upfront", "up front", "milestone", "milestones", "instalments", "installments", "half now", "half later", "50-50", "50/50", "invoice", "net 15", "net 30", "pay in parts", "pay in two", "two parts", "full payment", "payment terms", "payment schedule"],
  // "cash on delivery" is how the site's customers pay, not how the client pays you
  patterns: [whole("(?<!cash\\s)(?<!pay\\s)on\\s+delivery")],
};

export const TERMS_ANSWER =
  /\d{1,3}\s?%|\b(?:deposit|advance|upfront|up front|milestones?|instal?lments?|(?<!cash )(?<!pay )on delivery|on completion|half|50[-/ ]50|net \d+|(?:in )?(?:two|2) parts|in two|pay later|full payment (?:after|on|before)|after (?:it is|it's|the work is) (?:done|finished|live))\b/i;

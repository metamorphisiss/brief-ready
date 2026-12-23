import type { Loose, Words } from "./words/types";

export type Topic = "Payment" | "Features" | "Look" | "Assets" | "Hosting" | "Deadline";

/** How a node decides that an answer is specific enough (question 4). */
export type SpecificRule =
  | "mention" // naming it is specific enough (e.g. "about page")
  | "date" // an exact date
  | "amount" // an amount or range
  | "count" // a number of things
  | "choice" // one of `options` is named
  | "count_or_choice"
  | "terms" // a percentage or payment-terms phrase
  | "look" // a colour, font, link, reference or attached example
  | "owner" // says who does it
  | "domain"; // a domain name, or who buys it

export interface TreeNode {
  id: string;
  label: string;
  /** 1..8, see COMPONENTS. */
  component: number;
  parent?: string;
  topic: Topic;
  /** Blocking nodes must be Confirmed or Ruled out for their component to be settled. */
  blocks: boolean;
  /** Broad nodes ("what the site must do"): a negated sentence is not evidence for them, it just does not count. */
  aggregate?: boolean;
  /** Only exists once it comes up: a brochure site is never asked how visitors pay. */
  conditional?: boolean;
  /** Words that raise a conditional point without answering it ("home delivery" means someone has to pay). */
  impliedBy?: Words;
  keywords: string[];
  /** Extra words that mark a *question* about this point ("what date", "how much"), used for reply context only. */
  askKeywords?: string[];
  patterns?: string[];
  loose?: Loose[];
  specific: SpecificRule;
  options?: string[];
  ask: { short: string; email: string };
  /** Rough build hours, used by the quote generator (editable in Settings). */
  hours?: number;
}

export const COMPONENTS = [
  "Pages",
  "Features",
  "Look",
  "Content",
  "Deadline",
  "Budget and payment",
  "Hosting and domain",
  "Revisions and sign-off",
] as const;

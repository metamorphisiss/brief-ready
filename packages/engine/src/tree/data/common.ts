import type { TreeNode } from "../types";
import { EDITING, IMAGES, TEXT } from "../words/content";
import { ACCOUNTS, BOOKING, CONTACT, DELIVERY, FILES, FINDING, ORDERING, PAYING, UPDATES } from "../words/features";
import { LOGO, LOOK } from "../words/look";
import { BUDGET, TERMS } from "../words/money";
import { PAGE_COUNT, PAGES } from "../words/pages";
import { DEADLINE } from "../words/schedule";
import { DOMAIN, HOSTING, HOSTING_ANSWERS } from "../words/setup";
import { APPROVER, REVISION_ANSWERS, REVISIONS } from "../words/signoff";
import { all } from "../words/types";

// "what the site must do" is every capability a client can name
const SITE_FEATURES = all(BOOKING, ORDERING, DELIVERY, PAYING, CONTACT, ACCOUNTS, FINDING, FILES, UPDATES);

export const COMMON_NODES: TreeNode[] = [
  // 1. Pages
  {
    id: "pages.list", label: "Which pages", component: 1, topic: "Features", blocks: true, aggregate: true,
    keywords: PAGES.words, patterns: PAGES.patterns, loose: PAGES.loose, specific: "mention", hours: 3,
    ask: {
      short: "Which pages do you need: Home, About, Contact, Services, anything else?",
      email: "Which pages should the site have (for example Home, About, Services, Contact)? A rough list is fine.",
    },
  },
  {
    id: "pages.count", label: "How many pages", component: 1, topic: "Features", blocks: false,
    keywords: PAGE_COUNT.words, patterns: PAGE_COUNT.patterns, loose: PAGE_COUNT.loose,
    askKeywords: ["how many pages","how many"],
    specific: "count", hours: 0,
    ask: {
      short: "How many pages: 1 / 2–5 / 6+ / not sure?",
      email: "Roughly how many pages do you expect: 1, 2–5, 6 or more, or not sure yet?",
    },
  },
  // 2. Features
  {
    id: "features.core", label: "What the site must do", component: 2, topic: "Features", blocks: true, aggregate: true,
    keywords: SITE_FEATURES.words, patterns: SITE_FEATURES.patterns, loose: SITE_FEATURES.loose,
    specific: "mention", hours: 4,
    ask: {
      short: "What must the site do for visitors: book, buy, contact, sign up, something else?",
      email: "What should visitors be able to do on the site (for example book, buy, contact you, sign up)? Please list the must-haves.",
    },
  },
  {
    id: "features.edit", label: "Who edits content later", component: 2, topic: "Features", blocks: false,
    keywords: EDITING.words, patterns: EDITING.patterns, loose: EDITING.loose,
    specific: "mention",
    ask: {
      short: "After launch, will you update the content yourself, or should I?",
      email: "After launch, who will update text and images: you yourself, or should I handle changes?",
    },
  },
  // 3. Look
  {
    id: "look.style", label: "Look and feel", component: 3, topic: "Look", blocks: true, aggregate: true,
    keywords: LOOK.words, patterns: LOOK.patterns, loose: LOOK.loose,
    specific: "look", hours: 0,
    ask: {
      short: "Any colours, a site you like, or a style (e.g. minimal white vs bold)? A link is perfect.",
      email: "Could you share two or three sites you like (links are ideal) and any colours or fonts you already use?",
    },
  },
  {
    id: "look.logo", label: "Logo and brand", component: 3, topic: "Assets", blocks: false,
    keywords: LOGO.words, patterns: LOGO.patterns, loose: LOGO.loose, specific: "owner",
    ask: {
      short: "Do you have a logo and brand colours, or should I make a simple one?",
      email: "Do you already have a logo and brand colours or fonts? If not, should I design a simple one?",
    },
  },
  // 4. Content
  {
    id: "content.text", label: "Text and copy", component: 4, topic: "Assets", blocks: true,
    keywords: TEXT.words, patterns: TEXT.patterns, loose: TEXT.loose,
    specific: "owner", hours: 0,
    ask: {
      short: "Who writes the text for the pages: you or me? When can I have it?",
      email: "Who will write the text for each page, and by when can I expect it? I can also draft it if you prefer.",
    },
  },
  {
    id: "content.images", label: "Photos and images", component: 4, topic: "Assets", blocks: true,
    keywords: IMAGES.words, patterns: IMAGES.patterns, loose: IMAGES.loose,
    specific: "owner", hours: 0,
    ask: {
      short: "Do you have photos, or should I use stock images?",
      email: "Do you have photos and images ready, or should I use stock images? If you have them, when can you send them?",
    },
  },
  // 5. Deadline
  {
    id: "deadline.date", label: "Deadline", component: 5, topic: "Deadline", blocks: true,
    keywords: DEADLINE.words, patterns: DEADLINE.patterns, loose: DEADLINE.loose,
    askKeywords: ["when","what date","by when","date","live","launch","deadline","timeline","how soon","how fast"],
    specific: "date",
    ask: {
      short: "By what date do you need it live?",
      email: "By what date do you need the site to be live? If there is a launch or event, please mention it.",
    },
  },
  // 6. Budget and payment
  {
    id: "budget.amount", label: "Budget", component: 6, topic: "Payment", blocks: true,
    keywords: BUDGET.words, patterns: BUDGET.patterns, loose: BUDGET.loose,
    askKeywords: ["how much","range","spend","afford","budget","price"],
    specific: "amount", hours: 0,
    ask: {
      short: "What budget do you have in mind: a range is fine?",
      email: "What budget range do you have in mind for this project? A rough range is enough to scope it properly.",
    },
  },
  {
    id: "payment.terms", label: "Payment terms", component: 6, topic: "Payment", blocks: true,
    keywords: TERMS.words, patterns: TERMS.patterns, loose: TERMS.loose,
    askKeywords: ["pay","payment","deposit","upfront","advance","milestone"],
    specific: "terms",
    ask: {
      short: "Okay with 50% upfront and the rest on delivery?",
      email: "How would you like to handle payment: for example 50% upfront and 50% on delivery? Let me know if you prefer milestones.",
    },
  },
  // 7. Hosting and domain
  {
    id: "hosting.domain", label: "Domain name", component: 7, topic: "Hosting", blocks: true,
    keywords: DOMAIN.words, patterns: DOMAIN.patterns, loose: DOMAIN.loose,
    specific: "domain",
    ask: {
      short: "Do you already own a domain name, or should we buy one?",
      email: "Do you already own a domain name for the site? If not, who should buy it, and what name do you have in mind?",
    },
  },
  {
    id: "hosting.hosting", label: "Hosting", component: 7, topic: "Hosting", blocks: true,
    keywords: HOSTING.words, patterns: HOSTING.patterns, loose: HOSTING.loose,
    specific: "choice",
    options: HOSTING_ANSWERS,
    ask: {
      short: "Do you already have hosting, or should I set it up for you?",
      email: "Do you already have web hosting? If not, should I recommend and set one up, and who will pay for it?",
    },
  },
  // 8. Revisions and sign-off
  {
    id: "revisions.rounds", label: "Rounds of changes", component: 8, topic: "Payment", blocks: true,
    keywords: REVISIONS.words, patterns: REVISIONS.patterns, loose: REVISIONS.loose,
    askKeywords: ["how many rounds","how many revisions","rounds","revisions","changes"],
    specific: "count_or_choice", options: REVISION_ANSWERS,
    ask: {
      short: "How many rounds of changes are included: 1 / 2 / 3 / not sure?",
      email: "How many rounds of changes would you like included? I usually include two, with further rounds charged separately.",
    },
  },
  {
    id: "signoff.approver", label: "Who approves", component: 8, topic: "Deadline", blocks: true,
    keywords: APPROVER.words, patterns: APPROVER.patterns, loose: APPROVER.loose,
    specific: "owner",
    ask: {
      short: "Who gives the final approval, just you or someone else too?",
      email: "Who will give final approval on the design and content: only you, or does anyone else need to sign off?",
    },
  },
];

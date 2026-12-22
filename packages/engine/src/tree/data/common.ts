import type { TreeNode } from "../types";

const PAGE_NAMES = ["home page", "homepage", "landing page", "about", "about us", "contact", "contact us", "services", "service page", "pricing", "gallery", "menu", "portfolio", "faq", "team", "testimonials", "reviews", "careers", "events", "shop page", "booking page", "login page"];

export const COMMON_NODES: TreeNode[] = [
  // 1. Pages
  {
    id: "pages.list", label: "Which pages", component: 1, topic: "Features", blocks: true, aggregate: true,
    keywords: PAGE_NAMES, specific: "mention", hours: 3,
    ask: {
      short: "Which pages do you need: Home, About, Contact, Services, anything else?",
      email: "Which pages should the site have (for example Home, About, Services, Contact)? A rough list is fine.",
    },
  },
  {
    id: "pages.count", label: "How many pages", component: 1, topic: "Features", blocks: false,
    keywords: ["single page", "single-page", "one pager", "one-pager", "one page"],
    patterns: ["\\d{1,3}\\s*(?:-|–|to)?\\s*\\d{0,3}\\s*pages?", "(?:a few|some|several|many|couple of|few|handful of|lots of|bunch of)\\s+(?:more\\s+)?pages"],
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
    keywords: ["booking", "appointments", "login", "sign up", "signup", "register", "search", "contact form", "form", "newsletter", "subscribe", "chat", "whatsapp button", "payments", "online payment", "cms", "gallery", "map", "reviews", "membership", "dashboard", "calendar", "quote request", "enquiry", "inquiry", "online ordering", "order online", "online orders", "take orders"],
    patterns: ["order(?:s|ing)?\\s+(?:[a-z]+\\s+){0,2}online"],
    specific: "mention", hours: 4,
    ask: {
      short: "What must the site do for visitors: book, buy, contact, sign up, something else?",
      email: "What should visitors be able to do on the site (for example book, buy, contact you, sign up)? Please list the must-haves.",
    },
  },
  {
    id: "features.edit", label: "Who edits content later", component: 2, topic: "Features", blocks: false,
    keywords: ["edit it myself", "update it myself", "admin panel", "cms", "wordpress", "easy to update", "update the content", "change the text", "edit the content", "manage the content"],
    specific: "mention",
    ask: {
      short: "After launch, will you update the content yourself, or should I?",
      email: "After launch, who will update text and images: you yourself, or should I handle changes?",
    },
  },
  // 3. Look
  {
    id: "look.style", label: "Look and feel", component: 3, topic: "Look", blocks: true, aggregate: true,
    keywords: ["modern", "clean", "minimal", "minimalist", "colourful", "colorful", "bold", "premium", "elegant", "playful", "professional", "classic", "colours", "colors", "colour", "color", "palette", "theme", "style", "look and feel", "vibe", "font", "fonts", "dark mode", "reference", "inspiration", "sleek", "trendy", "fresh", "natural", "calm", "calming", "cosy", "cozy", "warm", "friendly", "luxurious", "luxury", "rustic", "vintage", "soft",
      "navy", "cream", "beige", "white", "black", "red", "blue", "green", "yellow", "orange", "purple", "pink", "gold", "teal", "maroon", "pastel", "earthy"],
    patterns: ["looks?\\s+(?:like|and feel|more|very)"],
    specific: "look", hours: 0,
    ask: {
      short: "Any colours, a site you like, or a style (e.g. minimal white vs bold)? A link is perfect.",
      email: "Could you share two or three sites you like (links are ideal) and any colours or fonts you already use?",
    },
  },
  {
    id: "look.logo", label: "Logo and brand", component: 3, topic: "Assets", blocks: false,
    keywords: ["logo", "brand guidelines", "brand kit", "brand colours", "brand colors", "branding"], specific: "owner",
    ask: {
      short: "Do you have a logo and brand colours, or should I make a simple one?",
      email: "Do you already have a logo and brand colours or fonts? If not, should I design a simple one?",
    },
  },
  // 4. Content
  {
    id: "content.text", label: "Text and copy", component: 4, topic: "Assets", blocks: true,
    keywords: ["content", "text", "copy", "copywriting", "copywriter", "write-up", "descriptions", "wording", "articles", "blog posts"],
    specific: "owner", hours: 0,
    ask: {
      short: "Who writes the text for the pages: you or me? When can I have it?",
      email: "Who will write the text for each page, and by when can I expect it? I can also draft it if you prefer.",
    },
  },
  {
    id: "content.images", label: "Photos and images", component: 4, topic: "Assets", blocks: true,
    keywords: ["photos", "photo", "pictures", "images", "image", "stock photos", "photoshoot", "photo shoot", "product photos", "videos", "video"],
    specific: "owner", hours: 0,
    ask: {
      short: "Do you have photos, or should I use stock images?",
      email: "Do you have photos and images ready, or should I use stock images? If you have them, when can you send them?",
    },
  },
  // 5. Deadline
  {
    id: "deadline.date", label: "Deadline", component: 5, topic: "Deadline", blocks: true,
    keywords: ["deadline", "launch", "go live", "going live", "live by", "due", "ready by", "need it by", "delivered by", "by the end of", "asap", "soon", "urgent", "timeline"],
    patterns: ["\\b(?:by|before|until|till)\\s+(?:the\\s+)?(?:\\d|next|end|tomorrow|this|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)"],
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
    keywords: ["budget", "price", "cost", "quote", "rate", "charge", "pay you", "spend", "afford", "fees"],
    askKeywords: ["how much","range","spend","afford","budget","price"],
    specific: "amount", hours: 0,
    ask: {
      short: "What budget do you have in mind: a range is fine?",
      email: "What budget range do you have in mind for this project? A rough range is enough to scope it properly.",
    },
  },
  {
    id: "payment.terms", label: "Payment terms", component: 6, topic: "Payment", blocks: true,
    keywords: ["deposit", "advance", "upfront", "up front", "milestone", "milestones", "instalments", "installments", "on delivery", "half now", "50-50", "50/50", "invoice", "net 15", "net 30", "pay in parts", "payment terms", "payment schedule"],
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
    keywords: ["domain", "domain name", "url", "website name", "web address"],
    patterns: ["(?<![@\\w.-])(?<!(?:like|similar to|such as|inspired by|as in|e\\.g\\.|see|check out|look at|looks like|feel like)\\s)[a-z0-9-]{3,}\\.(?:com|in|co\\.in|org|net|io|co|shop|store)\\b"],
    specific: "domain",
    ask: {
      short: "Do you already own a domain name, or should we buy one?",
      email: "Do you already own a domain name for the site? If not, who should buy it, and what name do you have in mind?",
    },
  },
  {
    id: "hosting.hosting", label: "Hosting", component: 7, topic: "Hosting", blocks: true,
    keywords: ["hosting", "host it", "hosted", "server", "godaddy", "hostinger", "bluehost", "aws", "vercel", "netlify", "wix", "squarespace", "shopify", "wordpress"],
    specific: "choice",
    options: ["godaddy", "hostinger", "bluehost", "aws", "vercel", "netlify", "wix", "squarespace", "shopify", "wordpress", "your choice", "you decide", "you choose", "you pick", "already have hosting", "already have a host", "existing hosting", "my hosting", "we have hosting", "i have hosting", "shared hosting", "your call"],
    ask: {
      short: "Do you already have hosting, or should I set it up for you?",
      email: "Do you already have web hosting? If not, should I recommend and set one up, and who will pay for it?",
    },
  },
  // 8. Revisions and sign-off
  {
    id: "revisions.rounds", label: "Rounds of changes", component: 8, topic: "Payment", blocks: true,
    keywords: ["revisions", "revision", "changes", "rounds", "round of", "edits", "tweaks", "modifications", "amendments", "unlimited changes"],
    askKeywords: ["how many rounds","how many revisions","rounds","revisions","changes"],
    specific: "count_or_choice", options: ["unlimited", "as many as needed", "no limit"],
    ask: {
      short: "How many rounds of changes are included: 1 / 2 / 3 / not sure?",
      email: "How many rounds of changes would you like included? I usually include two, with further rounds charged separately.",
    },
  },
  {
    id: "signoff.approver", label: "Who approves", component: 8, topic: "Deadline", blocks: true,
    keywords: ["approve", "approval", "sign off", "sign-off", "signoff", "final say", "decision maker", "decide", "decides", "final approval", "give the go ahead", "go-ahead", "feedback from"],
    specific: "owner",
    ask: {
      short: "Who gives the final approval, just you or someone else too?",
      email: "Who will give final approval on the design and content: only you, or does anyone else need to sign off?",
    },
  },
];

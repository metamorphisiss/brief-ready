/** Which pages, and how many. */
import { whole, type Words } from "./types";

export const PAGES: Words = {
  words: ["home page", "homepage", "landing page", "about", "about us", "contact", "contact us", "services", "service page", "pricing", "price list", "rate card", "gallery", "menu", "menu card", "portfolio", "faq", "faqs", "our story", "our team", "team", "testimonials", "reviews", "careers", "events", "shop page", "booking page", "login page"],
  patterns: [
    whole("(?:a|an|another|separate|one)\\s+(?:separate\\s+)?(?:page|section|tab)\\s+(?:for|about|showing|listing|with|on)"),
    whole("separate\\s+(?:page|section|tab)"),
  ],
};

export const PAGE_COUNT: Words = {
  words: ["single page", "single-page", "one pager", "one-pager", "one page"],
  patterns: ["(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\s+pages", "\\d{1,3}\\s*(?:-|–|to)?\\s*\\d{0,3}\\s*pages?", "(?:a few|some|several|many|couple of|few|handful of|lots of|bunch of)\\s+(?:more\\s+)?pages"],
};

export const NAVIGATION: Words = { words: ["navigation", "navbar", "nav bar", "top menu", "main menu", "menu bar", "sticky header", "dropdown menu", "footer"] };

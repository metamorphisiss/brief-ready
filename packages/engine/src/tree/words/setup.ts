/** Domain, hosting, languages and being found. */
import { whole, type Words } from "./types";

export const DOMAIN: Words = {
  words: ["domain", "domain name", "url", "website name", "web address"],
  patterns: ["(?<![@\\w.-])(?<!(?:like|similar to|such as|inspired by|as in|e\\.g\\.|see|check out|look at|looks like|feel like)\\s)[a-z0-9-]{3,}\\.(?:com|in|co\\.in|org|net|io|co|shop|store)\\b"],
};

export const DOMAIN_ANSWER =
  /\b[a-z0-9-]{3,}\.(?:com|in|co\.in|org|net|io|co|shop|store|app|dev)\b|\b(?:already (?:have|own|bought|registered)|(?:have|own|got) (?:a |the |my |our )?domain|(?:i'?ll|we'?ll|i will|we will) (?:buy|register|get)|(?:you|u) (?:can |should |could )?(?:buy|register|get)|please (?:buy|register)|need to (?:buy|register|get)|buy (?:one|it|the domain)|domain is)\b/i;

export const HOSTING: Words = { words: ["hosting", "host it", "hosted", "server", "godaddy", "hostinger", "bluehost", "aws", "vercel", "netlify", "wix", "squarespace", "shopify", "wordpress"] };
export const HOSTING_ANSWERS = ["godaddy", "hostinger", "bluehost", "aws", "vercel", "netlify", "wix", "squarespace", "shopify", "wordpress", "your choice", "you decide", "you choose", "you pick", "already have hosting", "already have a host", "existing hosting", "my hosting", "we have hosting", "i have hosting", "shared hosting", "your call"];

export const SEO: Words = {
  words: ["seo", "google ranking", "show up on google", "search engine", "google search", "meta tags", "sitemap", "keywords"],
  patterns: [whole("(?:find|found|rank|come\\s+up)\\s+(?:us\\s+)?on\\s+google") + "(?!\\s+maps?)"],
};

export const LANGUAGES: Words = { words: ["english", "hindi", "gujarati", "marathi", "tamil", "telugu", "kannada", "bengali", "punjabi", "bilingual", "multilingual", "languages", "language", "translation", "translations", "arabic", "french", "spanish"] };

export const ANALYTICS: Words = { words: ["analytics", "google analytics", "ga4", "tracking", "pixel", "facebook pixel", "heatmap", "search console"] };

export const ACCESSIBILITY: Words = { words: ["accessible", "accessibility", "wcag", "screen reader", "contrast", "alt text", "large text"] };

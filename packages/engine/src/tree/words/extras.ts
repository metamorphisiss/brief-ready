/** Smaller things a brochure site often has. */
import { onSite } from "./context";
import { whole, type Words } from "./types";

export const FORMS: Words = { words: ["contact form", "enquiry form", "inquiry form", "booking form", "form", "forms", "quote form", "lead form", "newsletter signup", "subscribe"] };
export const BLOG: Words = { words: ["blog", "blogs", "news", "articles", "updates section"], patterns: [whole("post(?:ing)?\\s+(?:new\\s+)?(?:articles?|recipes?|updates?|stories)")] };
export const SOCIAL: Words = {
  loose: [{ words: "whatsapp", when: onSite }],  words: ["instagram", "insta", "facebook", "youtube", "linkedin", "twitter", "social media", "social links", "whatsapp button", "whatsapp"] };
export const LOCATION: Words = { words: ["map", "google map", "directions", "location", "located", "where we are", "how to reach", "reach us", "address", "opening hours", "timings"] };
export const TESTIMONIALS: Words = { words: ["testimonials", "testimonial", "reviews", "client logos", "case studies", "awards"] };

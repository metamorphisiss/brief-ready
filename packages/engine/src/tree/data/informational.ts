import type { TreeNode } from "../types";

export const INFORMATIONAL_NODES: TreeNode[] = [
  {
    id: "info.navigation", label: "Menu and navigation", component: 1, topic: "Features", blocks: false,
    keywords: ["navigation", "navbar", "nav bar", "top menu", "main menu", "menu bar", "sticky header", "dropdown menu", "footer"], specific: "mention",
    ask: { short: "Simple top menu, or something special?", email: "Is a simple top menu enough, or do you have specific ideas for navigation?" },
  },
  {
    id: "info.forms", label: "Forms", component: 2, topic: "Features", blocks: false,
    keywords: ["contact form", "enquiry form", "inquiry form", "booking form", "form", "forms", "quote form", "lead form", "newsletter signup", "subscribe"], specific: "mention", hours: 2,
    ask: { short: "Which forms: contact, booking, quote request? Where should they go: email or WhatsApp?", email: "Which forms do you need (contact, booking, quote request), and where should the messages be delivered?" },
  },
  {
    id: "info.blog", label: "Blog or news", component: 2, topic: "Features", blocks: false,
    keywords: ["blog", "blogs", "news", "articles", "updates section"], specific: "mention", hours: 4,
    ask: { short: "Do you want a blog, and who will write posts?", email: "Do you want a blog or news section? If so, who will write and publish posts?" },
  },
  {
    id: "info.seo", label: "Search visibility (SEO)", component: 2, topic: "Features", blocks: false,
    keywords: ["seo", "google ranking", "show up on google", "search engine", "google search", "meta tags", "sitemap", "keywords"], specific: "mention", hours: 3,
    ask: { short: "Do you need basic SEO set-up (titles, descriptions, sitemap)?", email: "Do you need basic search visibility set-up (page titles, descriptions, sitemap), or something more?" },
  },
  {
    id: "info.languages", label: "Languages", component: 2, topic: "Features", blocks: false,
    keywords: ["english", "hindi", "gujarati", "marathi", "tamil", "bilingual", "multilingual", "languages", "language", "translation", "translations", "arabic", "french", "spanish"], specific: "mention", hours: 4,
    ask: { short: "Which languages should the site be in?", email: "Which languages should the site support, and who will provide the translations?" },
  },
  {
    id: "info.analytics", label: "Analytics and tracking", component: 2, topic: "Features", blocks: false,
    keywords: ["analytics", "google analytics", "ga4", "tracking", "pixel", "facebook pixel", "heatmap", "search console"], specific: "mention", hours: 1,
    ask: { short: "Do you want Google Analytics or similar tracking?", email: "Do you want visitor analytics (for example Google Analytics) set up?" },
  },
  {
    id: "info.accessibility", label: "Accessibility", component: 2, topic: "Look", blocks: false,
    keywords: ["accessible", "accessibility", "wcag", "screen reader", "contrast", "alt text", "large text"], specific: "mention",
    ask: { short: "Any accessibility needs (screen readers, large text)?", email: "Do you have any accessibility requirements, such as WCAG compliance or support for screen readers?" },
  },
  {
    id: "info.social", label: "Social links and feeds", component: 2, topic: "Features", blocks: false,
    keywords: ["instagram", "facebook", "youtube", "linkedin", "twitter", "social media", "social links", "whatsapp button", "whatsapp"], specific: "mention", hours: 1,
    ask: { short: "Which social accounts should the site link to or show?", email: "Which social accounts should the site link to, and do you want a live feed on the page?" },
  },
  {
    id: "info.maps", label: "Location and map", component: 2, topic: "Features", blocks: false,
    keywords: ["map", "google map", "directions", "location", "address", "opening hours", "timings"], specific: "mention", hours: 1,
    ask: { short: "Show a map, address and opening hours?", email: "Should the site show a map, your address and opening hours?" },
  },
  {
    id: "info.testimonials", label: "Testimonials and trust", component: 2, topic: "Features", blocks: false,
    keywords: ["testimonials", "testimonial", "reviews", "client logos", "case studies", "awards"], specific: "mention", hours: 2,
    ask: { short: "Do you want testimonials, and do you have them ready?", email: "Do you want testimonials or case studies on the site, and are they ready to share?" },
  },
];

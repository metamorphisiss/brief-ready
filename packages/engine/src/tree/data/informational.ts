import type { TreeNode } from "../types";
import { ANALYTICS, ACCESSIBILITY, LANGUAGES, SEO } from "../words/setup";
import { BLOG, FORMS, LOCATION, SOCIAL, TESTIMONIALS } from "../words/extras";
import {
  ACCOUNT_ANSWERS, ACCOUNT_DETAILS, ACCOUNTS, BOOKING, BOOKING_ANSWERS, BOOKING_DETAILS,
  DELIVERY, DELIVERY_ANSWERS, ORDERING, PAYING, PAYMENT_ANSWERS, PAYMENT_METHODS,
} from "../words/features";
import { NAVIGATION } from "../words/pages";
import { all } from "../words/types";

export const INFORMATIONAL_NODES: TreeNode[] = [
  // Follow-ups: these exist only once the client mentions the capability.
  {
    id: "info.booking", label: "Booking details", component: 2, topic: "Features", blocks: true, conditional: true,
    keywords: BOOKING_DETAILS.words, impliedBy: BOOKING,
    specific: "choice", options: BOOKING_ANSWERS, hours: 4,
    ask: {
      short: "Bookings: what gets booked, which time slots, and how should you be told?",
      email: "For bookings: what can people book, which days and time slots are open, and how should you be notified (WhatsApp, email)?",
    },
  },
  {
    id: "info.accounts", label: "Accounts and login", component: 2, topic: "Features", blocks: true, conditional: true,
    keywords: ACCOUNT_DETAILS.words, impliedBy: ACCOUNTS,
    specific: "choice", options: ACCOUNT_ANSWERS, hours: 5,
    ask: {
      short: "Logins: who signs in, what do they see, and by email, phone OTP or Google?",
      email: "Who needs to log in, what should they see once they do, and how should they sign in (email and password, phone OTP or Google)?",
    },
  },
  {
    id: "info.delivery", label: "Home delivery", component: 2, topic: "Features", blocks: true, conditional: true,
    keywords: DELIVERY.words, patterns: DELIVERY.patterns, loose: DELIVERY.loose,
    specific: "choice",
    options: DELIVERY_ANSWERS,
    hours: 6,
    ask: {
      short: "Home delivery: which areas, what delivery charge, and who delivers?",
      email: "For home delivery, which areas will you deliver to, is there a delivery charge or minimum order, and who delivers: your own staff or an app?",
    },
  },
  {
    id: "info.payment", label: "Payment options", component: 2, topic: "Payment", blocks: true, conditional: true,
    keywords: PAYMENT_METHODS.words, patterns: PAYMENT_METHODS.patterns, loose: PAYMENT_METHODS.loose,
    impliedBy: all(ORDERING, DELIVERY, PAYING),
    specific: "choice",
    options: PAYMENT_ANSWERS,
    hours: 4,
    ask: {
      short: "How should customers pay: UPI, cards or cash on delivery?",
      email: "How should customers pay for orders on the site (for example UPI, cards, cash on delivery)?",
    },
  },
  {
    id: "info.navigation", label: "Menu and navigation", component: 1, topic: "Features", blocks: false,
    keywords: NAVIGATION.words, patterns: NAVIGATION.patterns, loose: NAVIGATION.loose, specific: "mention",
    ask: { short: "Simple top menu, or something special?", email: "Is a simple top menu enough, or do you have specific ideas for navigation?" },
  },
  {
    id: "info.forms", label: "Forms", component: 2, topic: "Features", blocks: false,
    keywords: FORMS.words, patterns: FORMS.patterns, loose: FORMS.loose, specific: "mention", hours: 2,
    ask: { short: "Which forms: contact, booking, quote request? Where should they go: email or WhatsApp?", email: "Which forms do you need (contact, booking, quote request), and where should the messages be delivered?" },
  },
  {
    id: "info.blog", label: "Blog or news", component: 2, topic: "Features", blocks: false,
    keywords: BLOG.words, patterns: BLOG.patterns, loose: BLOG.loose, specific: "mention", hours: 4,
    ask: { short: "Do you want a blog, and who will write posts?", email: "Do you want a blog or news section? If so, who will write and publish posts?" },
  },
  {
    id: "info.seo", label: "Search visibility (SEO)", component: 2, topic: "Features", blocks: false,
    keywords: SEO.words, patterns: SEO.patterns, loose: SEO.loose, specific: "mention", hours: 3,
    ask: { short: "Do you need basic SEO set-up (titles, descriptions, sitemap)?", email: "Do you need basic search visibility set-up (page titles, descriptions, sitemap), or something more?" },
  },
  {
    id: "info.languages", label: "Languages", component: 2, topic: "Features", blocks: false,
    keywords: LANGUAGES.words, patterns: LANGUAGES.patterns, loose: LANGUAGES.loose, specific: "mention", hours: 4,
    ask: { short: "Which languages should the site be in?", email: "Which languages should the site support, and who will provide the translations?" },
  },
  {
    id: "info.analytics", label: "Analytics and tracking", component: 2, topic: "Features", blocks: false,
    keywords: ANALYTICS.words, patterns: ANALYTICS.patterns, loose: ANALYTICS.loose, specific: "mention", hours: 1,
    ask: { short: "Do you want Google Analytics or similar tracking?", email: "Do you want visitor analytics (for example Google Analytics) set up?" },
  },
  {
    id: "info.accessibility", label: "Accessibility", component: 2, topic: "Look", blocks: false,
    keywords: ACCESSIBILITY.words, patterns: ACCESSIBILITY.patterns, loose: ACCESSIBILITY.loose, specific: "mention",
    ask: { short: "Any accessibility needs (screen readers, large text)?", email: "Do you have any accessibility requirements, such as WCAG compliance or support for screen readers?" },
  },
  {
    id: "info.social", label: "Social links and feeds", component: 2, topic: "Features", blocks: false,
    keywords: SOCIAL.words, patterns: SOCIAL.patterns, loose: SOCIAL.loose, specific: "mention", hours: 1,
    ask: { short: "Which social accounts should the site link to or show?", email: "Which social accounts should the site link to, and do you want a live feed on the page?" },
  },
  {
    id: "info.maps", label: "Location and map", component: 2, topic: "Features", blocks: false,
    keywords: LOCATION.words, patterns: LOCATION.patterns, loose: LOCATION.loose, specific: "mention", hours: 1,
    ask: { short: "Show a map, address and opening hours?", email: "Should the site show a map, your address and opening hours?" },
  },
  {
    id: "info.testimonials", label: "Testimonials and trust", component: 2, topic: "Features", blocks: false,
    keywords: TESTIMONIALS.words, patterns: TESTIMONIALS.patterns, loose: TESTIMONIALS.loose, specific: "mention", hours: 2,
    ask: { short: "Do you want testimonials, and do you have them ready?", email: "Do you want testimonials or case studies on the site, and are they ready to share?" },
  },
];

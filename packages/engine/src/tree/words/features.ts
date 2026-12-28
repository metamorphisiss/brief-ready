/** What visitors can do on the site. One group per capability. */
import { onSite } from "./context";
import { all, whole, type Words } from "./types";

// who is doing the thing: the client's customers, not the client or the freelancer
const VISITORS = "(?:people|visitors?|users?|customers?|clients?|guests?|patients?|students?|members?|parents?|donors?|buyers?|diners?|they)";

export const BOOKING: Words = {
  loose: [{ words: "bookings?|reservations?|appointments?|availability", when: onSite }],
  words: ["booking", "reservation", "appointment", "apointment", "appoinment", "reservaton", "time slot", "slot booking", "rsvp", "trial class", "availability"],
  patterns: [
    // "book" the verb, not "book shop"
    whole("(?:to|can|should|also)\\s+(?:be\\s+able\\s+to\\s+)?(?:book|reserve)") + "(?!\\s+(?:shop|store|club|cover)s?\\b)",
    whole("(?:book|reserve|hold)\\s+(?:(?:a|an|the|their|my|your)\\s+(?:table|seat|slot|room|appointment|visit|session|ticket|class)s?|online)"),
    whole("schedul(?:e|es|ing)\\s+(?:(?:a|an|the|their)\\s+)?(?:session|visit|call|class|appointment|demo|meeting|consultation)s?"),
    whole("(?:book|reserve)\\s+kar(?:ne|na|\\s+sake)?"),
  ],
};

export const ORDERING: Words = {
  words: ["online ordering", "online order", "online orders", "order online", "take orders", "takeaway", "take-away", "order tracking", "place an order", "place orders"],
  patterns: [
    whole("order(?:s|ing)?\\s+(?:[a-z]+\\s+){0,2}online"),
    // "should order", not "in order to"
    whole("(?:to|can|should|will|also)\\s+order"),
    whole("order\\s+(?:from|through|on|via)\\s+(?:the|our|my)\\s+(?:web)?site"),
    whole("track\\s+(?:(?:their|the|my|an?)\\s+)?orders?"),
    whole("order\\s+kar(?:ne|na|\\s+sake)?"),
  ],
};

export const DELIVERY: Words = {
  loose: [{ words: "swiggy|zomato", when: onSite }],
  words: ["home delivery", "food delivery", "delivery orders", "doorstep delivery", "door delivery", "ghar pe delivery", "delivery area", "delivery charge", "takeaway", "take-away", "swiggy", "zomato", "delivry", "delivary"],
  patterns: [
    // "we deliver to …", not "when will you deliver the project"
    whole("deliver(?:s|ing)?\\s+(?:to|in|within|across|all\\s+over)"),
    whole("(?:food|orders?|parcels?|meals?)\\s+(?:(?:can\\s+be|get|are)\\s+)?delivered"),
    whole("(?:send|ship|courier)\\s+parcels?"),
    whole("delivery\\s+(?:bhi\\s+)?kar(?:ni|na|te)?"),
  ],
};

/** The site takes money from visitors. Not to be confused with how the client pays you. */
export const PAYING: Words = {
  loose: [{ words: "donations?|donate|payments", when: onSite }],
  words: ["online payment", "online payments", "payments", "payment gateway", "donate", "donation", "gift card", "gift voucher"],
  patterns: [
    whole("(?:pay|paying|payments?)\\s+(?:(?:fees?|bills?)\\s+)?online"),
    whole("accept(?:ing)?\\s+(?:(?:online|card)\\s+)?payments?"),
    whole("collect(?:ing)?\\s+(?:fees?|payments?)"),
    whole("(?:advance|deposit|token)(?:\\s+amount)?\\s+(?:from|by)\\s+" + VISITORS),
  ],
};

export const ENQUIRY: Words = {
  loose: [{ words: "forms?", when: onSite }],
  words: ["contact form", "form", "enquiry", "enquiries", "inquiry", "inquiries", "quote request"],
};

export const CHAT: Words = {
  loose: [{ words: "chats?", when: onSite }],
  words: ["chat", "whatsapp button", "message us", "messages us", "whatsapp us"],
  patterns: [whole(VISITORS + "\\s+(?:can\\s+|should\\s+|to\\s+)?(?:message|whatsapp|call|reach)\\s+us")],
};

export const CONTACT: Words = all(ENQUIRY, CHAT);

export const ACCOUNTS: Words = {
  loose: [{ words: "logins?|log in|sign up|signup|sign in|register|registration|memberships?", when: onSite }],
  words: ["login", "log in", "logging in", "logins", "sign in", "sign up", "signup", "register", "registration", "membership", "members only", "member area", "members area", "own account", "user account", "customer account", "student account", "their account"],
  patterns: [whole("(?:create|make|have)\\s+(?:an?\\s+|their\\s+)?accounts?"), whole("accounts?\\s+for\\s+" + VISITORS)],
};

export const FINDING: Words = {
  loose: [{ words: "search(?:es)?|maps?|calendars?|reviews?|dashboards?|gallery|filters?", when: onSite }],
  words: ["search", "filter", "shortlist", "calendar", "map", "gallery", "reviews", "ratings", "dashboard", "cms"],
};

export const FILES: Words = {
  words: [],
  patterns: [whole(VISITORS + "\\s+(?:(?:can|should|to|will|must)\\s+)?(?:be\\s+able\\s+to\\s+)?(?:upload|download)s?")],
};

export const UPDATES: Words = {
  words: ["newsletter", "subscribe", "subscription", "mailing list"],
  patterns: [whole("collect(?:ing)?\\s+(?:their\\s+)?(?:e-?mails?|phone\\s+numbers?)")],
};

// ---- follow-up details, asked only once the capability comes up ----

export const BOOKING_DETAILS: Words = { words: ["time slot", "booking confirmation", "party size", "seating capacity"] };
export const BOOKING_ANSWERS = ["whatsapp", "email", "sms", "phone call", "google calendar", "per day", "per slot", "tables", "seats"];

export const ACCOUNT_DETAILS: Words = { words: ["otp", "google login", "social login"] };
export const ACCOUNT_ANSWERS = ["otp", "google", "email", "phone", "password"];

export const PAYMENT_METHODS: Words = {
  words: ["upi", "cash on delivery", "pay on delivery", "cod", "payment gateway", "online payment", "pay online", "card payment", "razorpay", "stripe", "paypal", "paytm", "net banking", "netbanking"],
};
export const PAYMENT_ANSWERS = ["upi", "card", "cards", "cod", "cash", "cash on delivery", "pay on delivery", "razorpay", "stripe", "paypal", "paytm", "net banking", "netbanking"];

export const DELIVERY_ANSWERS = ["within", "km", "kms", "radius", "pincode", "free delivery", "flat", "swiggy", "zomato", "own rider", "own riders"];

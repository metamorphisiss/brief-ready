/** When it has to be ready. Exact dates are read by rules/dates.ts. */
import { whole, type Words } from "./types";

const OCCASIONS = "(?:diwali|holi|dussehra|navratri|eid|christmas|new year|the\\s+(?:launch|opening|wedding|season|event|festival))";

export const DEADLINE: Words = {
  words: ["deadline", "launch", "go live", "going live", "live by", "due", "ready by", "need it by", "delivered by", "by the end of", "asap", "soon", "urgent", "timeline", "jaldi"],
  patterns: [
    "\\b(?:by|before|until|till)\\s+(?:the\\s+)?(?:\\d|next|end|tomorrow|this|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)",
    whole("(?:before|by)\\s+" + OCCASIONS),
    whole("(?:in|within)\\s+(?:\\d+|one|two|three|four|five|six|a|an|a couple of|a few)\\s+(?:days?|weeks?|months?)"),
    whole("(?:we\\s+open|opening)\\s+(?:on|in|next|this)"),
  ],
};

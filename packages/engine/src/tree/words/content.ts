/** Words and pictures for the site, and who keeps them up to date. */
import { mentions } from "./context";
import { whole, type Words } from "./types";

export const TEXT: Words = {
  loose: [{ words: "texts?|copy|content", when: mentions(/\b(?:web ?site|site|page|write|writing|written|provide|send|supply|share|give|ready|draft|have|need|want|add|put)\b/i) }],
  words: ["content", "text", "copy", "copywriting", "copywriter", "write-up", "writing", "descriptions", "wording", "articles", "blog posts"],
  patterns: [whole("(?:write|writing)\\s+(?:about|the|up)"), whole("(?:menu|product|service|price|course|room)\\s+details")],
};

export const IMAGES: Words = {
  words: ["photos", "photo", "pictures", "pics", "images", "image", "snaps", "stock photos", "photoshoot", "photo shoot", "photographer", "product photos", "videos", "video", "footage"],
};

export const EDITING: Words = {
  words: ["edit it myself", "update it myself", "admin panel", "cms", "wordpress", "easy to update", "update the content", "change the text", "edit the content", "manage the content"],
  patterns: [
    // "i want to change the prices", "my staff should be able to update it"
    whole("(?:i|we|my\\s+(?:staff|team))\\s+(?:[a-z]+\\s+){0,4}(?:change|update|edit|add|upload)\\s+(?:(?:the|new|our|my)\\s+)*(?:prices?|menu|photos?|pictures?|content|items?|products?|text|it|them)"),
  ],
};

const ACK_WORDS = new Set([
  "hi", "hii", "hiii", "hello", "hey", "heyy", "hola", "namaste", "bye", "goodbye", "cheers",
  "thanks", "thank", "you", "thx", "ty", "tq", "tysm", "much", "so", "very", "a", "lot", "all",
  "ok", "okay", "okk", "k", "kk", "okie", "noted", "cool", "great", "nice", "awesome", "perfect",
  "fine", "alright", "np", "welcome", "lol", "haha", "hahaha", "hmm", "hmmm", "ya", "will", "do",
  "good", "morning", "evening", "afternoon", "night", "day", "gm", "gn", "regards", "best", "sir", "mam", "madam",
  "got", "it", "sounds", "that", "works", "sure", "thankyou", "pls", "please", "wow", "yay", "oh",
]);

const SYSTEM_PATTERNS: [RegExp, string][] = [
  [/<media omitted>|<attached:|image omitted|video omitted|sticker omitted|audio omitted|document omitted|gif omitted/i, "media line"],
  [/messages (and calls )?are end-to-end encrypted/i, "system message"],
  [/this message was deleted|you deleted this message/i, "deleted message"],
  [/^(missed (voice|video) call|(voice|video) call)\b/i, "call log"],
  [/changed (the )?(group|this group)|created group|added you|joined using|left$/i, "group event"],
];

const NON_WORD = /[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\s.,!?;:'"()\-_~*]/gu;

export function systemReason(text: string): string | null {
  for (const [re, reason] of SYSTEM_PATTERNS) if (re.test(text)) return reason;
  return null;
}

/**
 * A message is dropped only if it has no digits, is a bare greeting/thanks/acknowledgement
 * (every word is in the small lexicon) and has at most 4 words. Anything else is kept.
 */
export function noiseReason(text: string): string | null {
  const sys = systemReason(text);
  if (sys) return sys;
  const stripped = text.replace(NON_WORD, " ").trim();
  if (stripped === "") return "emoji or sticker only";
  if (/\d/.test(text)) return null;
  const words = stripped.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length > 4) return null;
  if (words.every((w) => ACK_WORDS.has(w))) return "greeting or thanks";
  return null;
}

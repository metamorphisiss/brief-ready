/**
 * Is a sentence asking for something on the website, or about something else: the client's own
 * business, or arranging the work with you? Used only for the doubtful words in each topic.
 */
const REQUEST =
  /\b(?:web ?site|site|web ?page|page|app|online|button|section|bar|feature|option|system|visitors?|customers?|users?|people|guests?|members?|patients?|students?|clients?|parents?|donors?|staff|allows?|let|should|must|add|put|shows?|include|(?<!no )need|want|would like|would be (?:good|nice|great)|please|also|possible|have a|(?:i|we) take)\b/i;

/** Talk between the client and you, not about what the site does. */
export const ASIDE =
  /\b(?:(?:send|give|share|sent|show) you|you (?:will )?(?:need|have) to|you will need|let'?s (?:chat|talk|discuss|meet|connect|catch up)|found (?:you|your)|text me|my (?:whatsapp |phone )?number|i sent)\b/i;

/** A request, or a short line such as "online reservations". */
export const onSite = (s: string) => !ASIDE.test(s) && (REQUEST.test(s) || s.trim().split(/\s+/).length <= 3);

/** A trustworthy sentence when it also has one of these words and is not an aside. */
export const mentions = (cue: RegExp) => (s: string) => cue.test(s) && !ASIDE.test(s);

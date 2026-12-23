/** Phrases that exclude what follows ("no blog", "don't need login", "without payments"). */
const NEG_BEFORE =
  /\b(?:no|not|never|without|skip|exclude|excluding|nothing like|no need for|no need to|not need|no plans? (?:for|to)|not (?:going|planning|looking) to|(?:don't|dont|do not|doesn't|doesnt|does not) (?:need|want|require|plan|include|use|sell|accept|offer|care)|(?:won't|wont|will not) (?:have|need|want|require|plan|include|use|sell|accept|offer))\b/gi;

const NEG_AFTER =
  /\b(?:not (?:needed|required|necessary|applicable)|isn'?t (?:needed|required|necessary)|aren'?t (?:needed|required)|(?:is|are) (?:not|n't) (?:needed|required|necessary)|out of scope|not (?:now|for now|in scope)|later|(?:is|are) not part)\b/i;

// "half now, half later" and "i'll send it later" say when, not no
const LATER_IS_WHEN = /\b(?:half|rest|balance|remaining|pay|send|share|able to (?:add|update|change|upload|edit))\b[^,.;]{0,30}\blater\b/i;

const CONTRAST = /\b(?:but|however|except|although|though|apart from|other than|instead)\b/i;

/**
 * Is the term at [start, end) of `sentence` negated? Looks for a negation cue shortly before it
 * (within 7 words and not across "but"/"except"), or an exclusion phrase right after it.
 */
export function isNegated(sentence: string, start: number, end: number): boolean {
  const before = sentence.slice(Math.max(0, start - 70), start);
  let cue: RegExpExecArray | null = null;
  NEG_BEFORE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NEG_BEFORE.exec(before))) cue = m;
  if (cue) {
    const between = before.slice(cue.index + cue[0].length);
    const words = between.trim().split(/\s+/).filter(Boolean).length;
    if (words <= 7 && !CONTRAST.test(between) && !/[,;.]/.test(between)) return true;
  }
  const after = sentence.slice(end, end + 45);
  const deferred = LATER_IS_WHEN.test(sentence) ? after.replace(/\blater\b/gi, "") : after;
  if (NEG_AFTER.test(deferred) && !CONTRAST.test(deferred.split(NEG_AFTER)[0] ?? "")) return true;
  return false;
}

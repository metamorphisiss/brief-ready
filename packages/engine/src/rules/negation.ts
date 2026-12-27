/** Phrases that exclude what follows ("no blog", "don't need login", "without payments"). */
const NEG_BEFORE =
  /\b(?:no|not|never|without|skip|exclude|excluding|nothing like|no need for|no need to|not need|no plans? (?:for|to)|not (?:going|planning|looking) to|(?:don't|dont|do not|doesn't|doesnt|does not) (?:need|want|require|plan|include|use|sell|accept|offer|care)|(?:won't|wont|will not) (?:have|need|want|require|plan|include|use|sell|accept|offer))\b/gi;

const NEG_AFTER =
  /\b(?:not (?:needed|required|necessary|applicable)|isn'?t (?:needed|required|necessary)|aren'?t (?:needed|required)|(?:is|are) (?:not|n't) (?:needed|required|necessary)|out of scope|not (?:now|for now|in scope)|later|(?:is|are) not part)\b/i;

// "half now, half later" and "i'll send it later" say when, not no
const LATER_IS_WHEN = /\b(?:half|rest|balance|remaining|pay|send|share|able to (?:add|update|change|upload|edit))\b[^,.;]{0,30}\blater\b/i;

/** Phrases with a "no" or "not" in them that turn nothing down. */
const HARMLESS = /\bno (?:problems?|worries|doubt|issues?)\b|\bwhy not\b|\bnot (?:only|just)\b/gi;

/** The client has not made up their mind: neither a yes nor a no. */
const UNDECIDED =
  /\b(?:not (?:(?:really|entirely|totally|completely|quite|yet|too|so) )?(?:sure|certain|decided)|unsure|undecided|(?:don't|dont|do not) know (?=if\b|whether\b|about\b)|(?:haven't|havent|have not|hasn't|hasnt|has not) (?:\w+ )?decided|no idea)/gi;

/** "won't work without payments", "can not launch without it": the thing after "without" is needed. */
const NOT_BEFORE_WITHOUT = /(?:\b(?:not|never|cannot|cant|dont|wont|doesnt)|n't)\s+(?:[\w']+\s+){0,5}$/i;
const WITHOUT_NEXT = /^\s+(?:[\w']+\s+){0,3}without\b/i;
const REFUSES_A_THING = /^(?:no\b|nothing|without|skip|exclud)/i;

const CONTRAST = /\b(?:but|however|except|although|though|apart from|other than|instead)\b/i;

/** Phones type a curly apostrophe. Same length, so offsets still hold. */
const plain = (s: string) => s.replace(/\u2019/g, "'");

/** Does a cue that ends just before `between` still reach the term after it? */
function reaches(between: string): boolean {
  const words = between.trim().split(/\s+/).filter(Boolean).length;
  return words <= 7 && !CONTRAST.test(between) && !/[,;.]/.test(between);
}

/** Does the client say they have not decided about what starts at `start`? */
export function isUndecided(sentence: string, start: number): boolean {
  const before = plain(sentence.slice(Math.max(0, start - 70), start));
  const cue = [...before.matchAll(UNDECIDED)].pop();
  if (!cue) return false;
  const between = before.slice(cue.index + cue[0].length);
  // in "not sure about hosting" the word "about" belongs to the phrase: it is not an About page
  if (between.trim() === "" && /^about\b/i.test(sentence.slice(start))) return false;
  return reaches(between);
}

/** Does this text itself say that something is undecided? */
export const saysUndecided = (text: string): boolean => plain(text).search(UNDECIDED) >= 0;

/**
 * Is the term at [start, end) of `sentence` negated? Looks for a negation cue shortly before it
 * (within 7 words and not across "but"/"except"), or an exclusion phrase right after it.
 */
export function isNegated(sentence: string, start: number, end: number): boolean {
  if (isUndecided(sentence, start)) return false;
  const after = plain(sentence.slice(end, end + 45));
  const before = plain(sentence.slice(Math.max(0, start - 70), start)).replace(HARMLESS, (x) => "_".repeat(x.length));
  let cue: RegExpExecArray | null = null;
  NEG_BEFORE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NEG_BEFORE.exec(before))) cue = m;
  if (cue) {
    const between = before.slice(cue.index + cue[0].length);
    // "don't launch without X" sets a condition; "don't need a blog without X" still turns the blog down
    const needed = /^without$/i.test(cue[0])
      ? NOT_BEFORE_WITHOUT.test(before.slice(0, cue.index))
      : !REFUSES_A_THING.test(cue[0]) && !/\b(?:an?|the|any)\b/i.test(between) && WITHOUT_NEXT.test(after);
    if (!needed && reaches(between)) return true;
  }
  const deferred = LATER_IS_WHEN.test(sentence) ? after.replace(/\blater\b/gi, "") : after;
  if (NEG_AFTER.test(deferred) && !CONTRAST.test(deferred.split(NEG_AFTER)[0] ?? "")) return true;
  return false;
}

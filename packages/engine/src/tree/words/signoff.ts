/** Rounds of changes, who approves, and who is responsible for what. */
import { mentions } from "./context";
import { whole, type Words } from "./types";

export const REVISIONS: Words = {
  words: ["revisions", "revision", "changes", "rounds", "round of", "edits", "tweaks", "tweak it", "modifications", "amendments", "unlimited changes"],
  patterns: [whole("change\\s+(?:things|it|stuff)\\s+(?:a\\s+)?(?:few|couple|some)(?:\\s+of)?\\s+times?")],
};
export const REVISION_ANSWERS = ["unlimited", "as many as needed", "no limit", "a few times"];

export const APPROVER: Words = {
  loose: [{ words: "decides?", when: mentions(/\b(?:design|web ?site|site|project|final|approv\w*|owner|boss|partner|father|mother|dad|mom|team|manager|will)\b/i) }],
  words: ["approve", "approval", "sign off", "sign-off", "signoff", "final say", "final call", "decision maker", "decide", "decides", "final approval", "give the go ahead", "go-ahead", "feedback from", "has to agree", "needs to agree", "to agree"],
};

/** A clear "who": who writes, supplies, decides or signs off. */
export const OWNER_ANSWER =
  /\b(?:i|we|my|our|you|u|client|team|designer|developer|owner)\b[^.!?\n]{0,55}\b(?:write|writing|wrote|provide|send|supply|share|give|have|has|already|prepare|handle|take care|ready|design|create|make|shoot|approve|agree|decide|decides|decision|sign off|final|own|bought|got|will do|can do|do)\b|\b(?:will|to|shall) be (?:provided|sent|written|supplied|shared|ready)\b|\bcopywrit|\bcontent writer|\bstock (?:photos?|images?)|\buse stock\b|\b(?:don'?t|do not|dont) have\b|\bno logo\b|\byour (?:choice|call)\b/i;

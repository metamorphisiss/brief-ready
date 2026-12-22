import type { Message, Responsibility } from "../types";

const VERBS =
  "send|provide|share|write|give|get|arrange|handle|buy|take care of|supply|prepare|upload|create|design|build|host|deploy|set up|setup|manage|approve|sign off|pay|collect|shoot|take|record|translate|proofread|review|own";

const I_WILL = new RegExp(
  `\\b(?:i|we)(?:'ll|’ll| will| can| shall| would| am going to|'m going to| are going to)\\s+(?:also\\s+|then\\s+)?(${VERBS})\\b([^.!?\\n]{0,70})`,
  "gi",
);
const YOU_WILL = new RegExp(
  `\\b(?:you|u)(?:'ll|’ll| will| can| should| need to| have to| are going to|'re going to| would)\\s+(?:also\\s+|then\\s+)?(${VERBS})\\b([^.!?\\n]{0,70})`,
  "gi",
);
const YOU_DIRECT = new RegExp(`\\b(?:you|u)\\s+(?:also\\s+)?(write|handle|design|decide|choose|pick|build|set up|host|buy|manage|take care of|do)\\b([^.!?\\n]{0,70})`, "gi");
const CAN_YOU = new RegExp(`\\b(?:can|could|would) you\\s+(?:please\\s+)?(${VERBS})\\b([^.!?\\n]{0,70})`, "gi");
const MY_THING = /\b(?:my|our)\s+(?:team|designer|developer|nephew|brother|sister|partner|friend|cousin|agency|colleague)\s+(?:will|can|is going to)\s+([a-z ]{3,25})([^.!?\n]{0,60})/gi;

/** Cut a captured phrase at the first clause break. */
const clause = (s: string) => s.split(/[,;]| but | because | so /i)[0].trim().replace(/\s+/g, " ");

/** Who owns what: "I'll send the logo" from the client = client; "you handle hosting" = me. */
export function findResponsibilities(messages: Message[]): Responsibility[] {
  const out: Responsibility[] = [];
  const add = (m: Message, who: "client" | "me", re: RegExp) => {
    re.lastIndex = 0;
    let x: RegExpExecArray | null;
    while ((x = re.exec(m.text))) {
      const start = m.source.start + x.index;
      out.push({
        who,
        what: clause(`${x[1]}${x[2] ?? ""}`),
        quote: x[0],
        messageId: m.id,
        start,
        end: start + x[0].length,
      });
    }
  };
  for (const m of messages) {
    const speakerIsMe = m.role === "me";
    add(m, speakerIsMe ? "me" : "client", I_WILL);
    add(m, speakerIsMe ? "client" : "me", YOU_WILL);
    add(m, speakerIsMe ? "client" : "me", CAN_YOU);
    add(m, speakerIsMe ? "client" : "me", YOU_DIRECT);
    // "my nephew will design it": the speaker's side owns it
    MY_THING.lastIndex = 0;
    let x: RegExpExecArray | null;
    while ((x = MY_THING.exec(m.text))) {
      const start = m.source.start + x.index;
      out.push({ who: speakerIsMe ? "me" : "client", what: clause(`${x[1]}${x[2] ?? ""}`), quote: x[0], messageId: m.id, start, end: start + x[0].length });
    }
  }
  out.sort((a, b) => a.start - b.start);
  return out;
}

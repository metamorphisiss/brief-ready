import { questionText, type MessageTone, type NodeResult } from "@/lib/engine";
import { inr } from "@/lib/money";
import { finish, type MessageBase, type WrittenMessage } from "@/lib/quoteMessage";

/** "name@bank". An email address has a dot after the @, a UPI ID does not. */
export const isUpiId = (s: string) => /^[\w.-]{2,}@[a-z][a-z0-9]+$/i.test(s.trim());

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export interface ReminderInput extends MessageBase {
  /** The payment row, e.g. "Deposit". */
  label: string;
  /** Its share of the total. */
  pct: number;
  amount: number;
  /** YYYY-MM-DD */
  due?: string;
  today: string;
  /** When the quote was marked as accepted. */
  acceptedAt?: string;
  /** The client's own words about paying, only when they settled it. */
  agreed?: string;
  upiId?: string;
}

type Stage = "early" | "undated" | "late" | "later" | "latest";

function stageOf(due: string | undefined, today: string): Stage {
  if (!due) return "undated";
  const days = Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000);
  return days <= 0 ? "early" : days <= 7 ? "late" : days <= 21 ? "later" : "latest";
}

const OPEN: Record<Stage, Record<MessageTone, (what: string, due: string) => string>> = {
  early: {
    friendly: (w, d) => `Just a quick heads-up that ${w} is due on ${d}.`,
    neutral: (w, d) => `A note that ${w} is due on ${d}.`,
    formal: (w, d) => `This is to let you know that ${w} is due on ${d}.`,
  },
  undated: {
    friendly: (w) => `A quick note about ${w}, which is still open.`,
    neutral: (w) => `A note about ${w}, which is still open.`,
    formal: (w) => `I am writing about ${w}, which is still open.`,
  },
  late: {
    friendly: (w, d) => `A small reminder that ${w} was due on ${d}. It may have slipped through.`,
    neutral: (w, d) => `A reminder that ${w} was due on ${d}.`,
    formal: (w, d) => `This is a reminder that ${w} was due on ${d}.`,
  },
  later: {
    friendly: (w, d) => `I'm following up on ${w}, which was due on ${d} and hasn't reached me yet.`,
    neutral: (w, d) => `I'm following up on ${w}, which was due on ${d} and has not arrived yet.`,
    formal: (w, d) => `I am following up on ${w}, which was due on ${d} and has not yet been received.`,
  },
  latest: {
    friendly: (w, d) => `I need to sort out ${w} with you. It was due on ${d} and is still unpaid.`,
    neutral: (w, d) => `${w[0].toUpperCase()}${w.slice(1)} was due on ${d} and is still unpaid.`,
    formal: (w, d) => `${w[0].toUpperCase()}${w.slice(1)} was due on ${d} and remains unpaid.`,
  },
};

const CLOSE: Record<Stage, Record<MessageTone, string>> = {
  early: { friendly: "Thank you!", neutral: "Thank you.", formal: "Thank you." },
  undated: { friendly: "When would be a good day for you to pay it?", neutral: "Which day can you pay it?", formal: "Kindly let me know when you expect to pay it." },
  late: { friendly: "Could you send it when you get a moment? If you already have, please ignore this.", neutral: "Could you send it this week? If you already have, please ignore this.", formal: "Kindly arrange the payment. If you have already done so, please ignore this message." },
  later: { friendly: "Could you tell me which day you'll be able to pay?", neutral: "Please let me know which day you will pay.", formal: "Kindly confirm the date on which it will be paid." },
  latest: { friendly: "Please pay it this week, or call me so we can agree on a date.", neutral: "Please pay it this week, or reply with a firm date.", formal: "Kindly pay it within this week, or reply with a confirmed date." },
};

/** Their words back up the request only if they are about the same split. */
function backsUp(agreed: string, pct: number): boolean {
  const said = [...agreed.matchAll(/(\d{1,3})\s*%/g)].map((m) => Number(m[1]));
  // an extra is not a share of the quote, so what they said about the split is not about it
  return pct > 0 && agreed.length <= 160 && said.every((n) => n === pct || n === 100 - pct);
}

/** A polite nudge that gets firmer with time. Plain templates: no AI, and nothing claimed that is not on record. */
export function paymentReminder(i: ReminderInput): WrittenMessage {
  const stage = stageOf(i.due, i.today);
  const what = `the payment of ${inr(i.amount)} for ${i.subjectName} (${i.label.toLowerCase()})`;
  const body = [OPEN[stage][i.tone](what, i.due ? day(i.due) : "")];

  const proof = [
    i.acceptedAt ? `The quote was accepted on ${day(i.acceptedAt)}.` : "",
    i.agreed && backsUp(i.agreed, i.pct) ? `On payment, you said: "${i.agreed.trim()}"` : "",
  ].filter(Boolean);
  if (proof.length) body.push("", proof.join(" "));
  if (i.upiId && isUpiId(i.upiId)) body.push("", `You can pay ${inr(i.amount)} by UPI to ${i.upiId.trim()}, with the note "${i.subjectName}, ${i.label.toLowerCase()}".`);
  body.push("", CLOSE[stage][i.tone]);
  return finish(i, `Payment for ${i.subjectName}`, body);
}

/** Asks the client to settle what could hold up a payment. */
export function settleMessage(i: MessageBase & { points: NodeResult[] }): WrittenMessage {
  const open = {
    friendly: `A few quick things to settle for ${i.subjectName}, so nothing gets held up later:`,
    neutral: `A few things to settle for ${i.subjectName}:`,
    formal: `Kindly confirm the following for ${i.subjectName}:`,
  }[i.tone];
  return finish(i, `A few questions about ${i.subjectName}`, [open, "", ...i.points.map((n, k) => `${k + 1}. ${questionText(n, i.channel)}`)]);
}

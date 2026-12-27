import { firstName, type Channel, type MessageTone, type Quote } from "@/lib/engine";
import { inr } from "@/lib/money";

/** What every message needs, whatever it is about. */
export interface MessageBase {
  clientName: string;
  /** What it is about, e.g. the project name. */
  subjectName: string;
  tone: MessageTone;
  channel: Channel;
  myName?: string;
}

export interface QuoteMessageInput extends MessageBase {
  q: Pick<Quote, "total" | "lines" | "notIncluded" | "rush" | "extras" | "tax" | "discount">;
  depositPct: number;
}

export interface WrittenMessage {
  /** Email only. */
  subject?: string;
  text: string;
}

const SIGN: Record<MessageTone, string> = { friendly: "Best,", neutral: "Regards,", formal: "Kind regards," };

function greeting(tone: MessageTone, clientName: string) {
  const name = firstName(clientName);
  if (tone === "formal") return `Dear ${name || "Sir or Madam"},`;
  return `Hi${name ? " " + name : ""}${tone === "friendly" ? "!" : ","}`;
}

/** Adds the greeting, and for an email the subject and signature. */
export function finish(i: MessageBase, subject: string, body: string[]): WrittenMessage {
  const lines = [greeting(i.tone, i.clientName), "", ...body];
  if (i.channel !== "email") return { text: lines.join("\n") };
  return { subject, text: [...lines, "", SIGN[i.tone], ...(i.myName ? [i.myName] : [])].join("\n") };
}

/** The message that goes with the quote. Plain templates: no AI. */
export function quoteMessage(i: QuoteMessageInput): WrittenMessage {
  const { q, tone, depositPct } = i;
  const open = {
    friendly: `Here's the quote for ${i.subjectName}:`,
    neutral: `The quote for ${i.subjectName}:`,
    formal: `Please find below the quote for ${i.subjectName}.`,
  }[tone];
  const items = q.lines.map((l) => `- ${l.label}: ${inr(l.amount)}`);
  if (q.rush) items.push(`- Rush (tight deadline): ${inr(q.rush)}`);
  if (q.extras) items.push(`- Extra rounds of changes: ${inr(q.extras)}`);
  if (q.discount) items.push(`- Discount: -${inr(q.discount)}`);
  if (q.tax) items.push(`- Tax: ${inr(q.tax)}`);
  // one item is its own total: the same figure twice reads like a mistake
  if (items.length > 1) items.push("", `Total: ${inr(q.total)}`);
  const pay = depositPct >= 100 ? "Full payment to start." : depositPct <= 0 ? "Full payment on delivery." : `${depositPct}% to start, the rest on delivery.`;
  const left = q.notIncluded.length ? ["", `Not included yet, as we still need to settle it: ${q.notIncluded.map((x) => x.label).join(", ")}.`] : [];
  const ask = { friendly: "Shall I go ahead?", neutral: "Let me know if I should go ahead.", formal: "Kindly confirm if I may proceed." }[tone];
  return finish(i, `Quote for ${i.subjectName}`, [open, "", ...items, ...left, "", `Payment: ${pay}`, "", ask]);
}

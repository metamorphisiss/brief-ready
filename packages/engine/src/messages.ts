import type { Analysis } from "./analyse";
import { formatValue } from "./brief";
import type { NodeResult } from "./tree/evaluate";
import type { Topic } from "./tree/types";

export type Channel = "whatsapp" | "email" | "slack";
export type MessageTone = "friendly" | "neutral" | "formal";
export type TopicId = Topic | "Meet";

export const TOPICS: TopicId[] = ["Payment", "Features", "Look", "Assets", "Hosting", "Deadline", "Meet"];

/** Most questions in one message. Overflow carries to the next message ("Next up"). */
export const MAX_QUESTIONS: Record<Channel, number> = { whatsapp: 3, slack: 3, email: 5 };

/** Longest mailto body before we cut it (browsers and mail apps choke on very long links). */
export const MAILTO_LIMIT = 1800;

export interface DraftOptions {
  topic: TopicId;
  channel: Channel;
  tone?: MessageTone;
  clientName?: string;
  /** Used in the email sign-off. */
  myName?: string;
  projectName?: string;
  /** Which page of questions to draft (0 = the first batch, 1 = "Next up"). */
  page?: number;
  /** Ask exactly these points (node ids) instead of a page of them. */
  only?: string[];
  /** Optional "please reply by" text, e.g. "Friday 19 Dec". */
  replyBy?: string;
  /** Meet only: the two time slots, typed by the user. */
  slots?: [string, string];
}

export interface Draft {
  topic: TopicId;
  channel: Channel;
  /** Email only. */
  subject?: string;
  text: string;
  /** The nodes asked about in this draft, in order. */
  nodeIds: string[];
  /** How many questions are left for a later message. */
  remaining: number;
  page: number;
  /** True when there is nothing left to ask on this topic. */
  empty: boolean;
}

/** What clean() calls the sender of text that names nobody. A label, not a person. */
const NO_NAME = /^(?:pasted text|notes)$/i;

/** The first name to greet someone by, or "" when we do not know it. */
export const firstName = (full?: string) => (full && !NO_NAME.test(full.trim()) ? (full.trim().split(/\s+/)[0] ?? "") : "");

/** Who the client probably is: the first person in the chat, if the chat names anyone. */
export const clientSpeaker = (speakers: string[]) => speakers.find((s) => !NO_NAME.test(s)) ?? "";

/** Questions still open on a topic, blocking ones first, then parents before children, then tree order. */
export function openQuestions(a: Analysis, topic: Topic): NodeResult[] {
  const nodes = a.evaluation.nodes;
  const byId = a.evaluation.byId;
  const depth = (n: NodeResult): number => {
    let d = 0;
    for (let p = n.parent ? byId[n.parent] : undefined; p; p = p.parent ? byId[p.parent] : undefined) d++;
    return d;
  };
  const rank = (n: NodeResult) => nodes.indexOf(n);
  return nodes
    .filter((n) => n.topic === topic)
    // A blocking gap is always worth asking; an optional point only once the client has mentioned it vaguely.
    .filter((n) => (n.state === "missing" && n.blocks) || n.state === "unclear")
    // never ask about something whose parent was ruled out
    .filter((n) => !n.parent || byId[n.parent]?.state !== "ruled_out")
    .sort((x, y) => Number(y.blocks) - Number(x.blocks) || depth(x) - depth(y) || rank(x) - rank(y));
}

/** How many questions are open per topic, for the chips' badges. */
export function topicCounts(a: Analysis): Record<Topic, number> {
  const out = {} as Record<Topic, number>;
  for (const t of TOPICS) if (t !== "Meet") out[t] = openQuestions(a, t).length;
  return out;
}

/** The question text for a node: a quick-choice rewrite of a vague word if there is one, else the node's own question. */
export function questionText(n: NodeResult, channel: Channel): string {
  // A time-word fix ("how flexible…", "by when…") only makes sense for the deadline: "budget is flexible" must ask about the budget.
  const hit = n.vagueHits.find((h) => h.category !== "time" || n.topic === "Deadline");
  if (n.state === "unclear" && hit) return hit.fix;
  return channel === "email" ? n.ask.email : n.ask.short;
}

/** One line of what the client has already settled on this topic (or overall, if the topic has nothing yet). */
function understood(a: Analysis, topic: TopicId): string {
  const settled = a.evaluation.nodes.filter((n) => n.state === "confirmed" && n.value);
  const own = settled.filter((n) => n.topic === topic);
  const pick = (own.length ? own : settled).slice(0, 3);
  return pick.map((n) => `${n.label.toLowerCase()} ${formatValue(n.value!)}`).join(", ");
}

const OPENER: Record<MessageTone, (name: string, channel: Channel) => string> = {
  friendly: (n, c) => (c === "email" ? `Hi${n ? " " + n : ""}, hope you're well!` : `Hi${n ? " " + n : ""}!`),
  neutral: (n) => `Hi${n ? " " + n : ""},`,
  formal: (n) => `Dear${n ? " " + n : " Sir or Madam"},`,
};

const LEAD: Record<MessageTone, (understoodLine: string, count: number) => string> = {
  friendly: (u, c) => (u ? `Here is what I understood so far: ${u}. ` : "") + (c === 1 ? "One quick question:" : "A few quick questions:"),
  neutral: (u, c) => (u ? `So far I have: ${u}. ` : "") + (c === 1 ? "One question:" : "A few questions:"),
  formal: (u, c) => (u ? `To summarise what I have understood so far: ${u}. ` : "") + (c === 1 ? "I would like to confirm one point:" : "I would like to confirm the following:"),
};

const CLOSER: Record<MessageTone, (replyBy?: string) => string> = {
  friendly: (r) => (r ? `Could you reply by ${r}? That keeps everything on track. Thanks!` : "Thanks a lot!"),
  neutral: (r) => (r ? `Please reply by ${r} if you can. Thank you.` : "Thank you."),
  formal: (r) => (r ? `I would be grateful for your reply by ${r}. Thank you for your time.` : "Thank you for your time."),
};

const SIGN: Record<MessageTone, string> = { friendly: "Best,", neutral: "Regards,", formal: "Kind regards," };

/** A message about one topic, ready to copy. Pure string templates: no AI, no network. */
export function draftMessage(a: Analysis, o: DraftOptions): Draft {
  const tone = o.tone ?? "friendly";
  const name = firstName(o.clientName);
  const page = o.page ?? 0;
  const topicLabel = o.topic === "Meet" ? "a quick call" : o.topic.toLowerCase();
  const subject = `${o.projectName ? o.projectName + ": " : ""}${o.topic === "Meet" ? "quick call" : `a few questions on ${topicLabel}`}`;
  const withSign = (body: string) =>
    o.channel === "email" ? `${body}\n\n${SIGN[tone]}${o.myName ? `\n${o.myName}` : ""}` : body;

  if (o.topic === "Meet") {
    const [x, y] = o.slots ?? ["", ""];
    const ask =
      x && y
        ? `Would a 15-minute call on ${x} or ${y} work for you?`
        : x || y
          ? `Would a 15-minute call on ${x || y} work for you?`
          : "Would a 15-minute call this week work for you? Tell me a time that suits you.";
    const text = withSign([OPENER[tone](name, o.channel), "", ask, "", CLOSER[tone]()].join("\n"));
    return { topic: "Meet", channel: o.channel, subject: o.channel === "email" ? subject : undefined, text, nodeIds: [], remaining: 0, page: 0, empty: false };
  }

  const all = openQuestions(a, o.topic);
  const limit = MAX_QUESTIONS[o.channel];
  const batch = o.only ? all.filter((n) => o.only!.includes(n.id)) : all.slice(page * limit, page * limit + limit);
  const remaining = Math.max(0, all.length - ((o.only ? 0 : page * limit) + batch.length));
  if (batch.length === 0) {
    return { topic: o.topic, channel: o.channel, subject: undefined, text: "", nodeIds: [], remaining: 0, page, empty: true };
  }
  const lines = batch.map((n, i) => `${i + 1}. ${questionText(n, o.channel)}`);
  const body = [
    OPENER[tone](name, o.channel),
    "",
    // one pointed question needs no recap in front of it
    LEAD[tone](page === 0 && o.only?.length !== 1 ? understood(a, o.topic) : "", batch.length),
    ...lines,
    "",
    CLOSER[tone](o.replyBy),
  ].join("\n");
  return {
    topic: o.topic,
    channel: o.channel,
    subject: o.channel === "email" ? subject : undefined,
    text: withSign(body),
    nodeIds: batch.map((n) => n.id),
    remaining,
    page,
    empty: false,
  };
}

// ---------- contact and links ----------

export interface Contact {
  email?: string;
  /** Digits only, with country code. */
  phone?: string;
}

/** Pull an email and a phone number out of the free-text contact field. */
export function parseContact(contact: string, defaultCountryCode = "91"): Contact {
  const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(contact)?.[0];
  const rest = email ? contact.replace(email, " ") : contact;
  const digits = /\+?\d[\d\s().-]{7,}\d/.exec(rest)?.[0];
  let phone: string | undefined;
  if (digits) {
    const d = digits.replace(/\D/g, "");
    if (digits.trim().startsWith("+")) phone = d;
    else if (d.length === 10) phone = defaultCountryCode + d;
    else if (d.length === 11 && d.startsWith("0")) phone = defaultCountryCode + d.slice(1);
    else if (d.length >= 11 && d.length <= 15) phone = d;
  }
  return { email, phone };
}

/** `https://wa.me/<phone>?text=<encoded>`, or null when there is no phone number (then the app only offers Copy). */
export function whatsappLink(phone: string | undefined, text: string): string | null {
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export interface MailLink {
  href: string;
  /** The body was cut to fit; tell the user and offer Copy for the full text. */
  truncated: boolean;
}

export function mailtoLink(email: string | undefined, subject: string, body: string): MailLink | null {
  if (!email) return null;
  const truncated = body.length > MAILTO_LIMIT;
  const text = truncated ? body.slice(0, MAILTO_LIMIT).replace(/\s+\S*$/, "") + "…" : body;
  return { href: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`, truncated };
}

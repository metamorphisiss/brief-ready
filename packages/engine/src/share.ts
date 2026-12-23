import type { Analysis } from "./analyse";
import { openQuestions, questionText, TOPICS, type TopicId } from "./messages";

/** What the client sees: a question and a box. Never internal notes, rates, other projects or the freelancer's analysis. */
export interface ShareQuestion {
  id: string;
  nodeId: string;
  label: string;
  topic: TopicId;
  text: string;
}

export interface ShareAnswer {
  questionId: string;
  text: string;
}

export const MAX_ANSWER_CHARS = 5000;
export const MAX_TOTAL_ANSWER_CHARS = 20000;
export const MAX_SHARE_QUESTIONS = 12;
export const DEFAULT_EXPIRY_DAYS = 14;

/** Open questions the freelancer can choose to share, most important first, across all topics. */
export function shareableQuestions(a: Analysis): ShareQuestion[] {
  const out: ShareQuestion[] = [];
  const seen = new Set<string>();
  for (const t of TOPICS) {
    if (t === "Meet") continue;
    for (const n of openQuestions(a, t)) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      out.push({ id: `q${out.length + 1}`, nodeId: n.id, label: n.label, topic: t, text: questionText(n, "whatsapp") });
    }
  }
  return out;
}

export type AnswerCheck = { ok: true; answers: ShareAnswer[] } | { ok: false; reason: "empty" | "too_long" | "unknown_question" | "too_many" };

/** Server-side check of what a client submitted. Trims, drops blanks, enforces the caps. */
export function checkAnswers(questions: ShareQuestion[], raw: { questionId: string; text: string }[]): AnswerCheck {
  if (raw.length > MAX_SHARE_QUESTIONS) return { ok: false, reason: "too_many" };
  const known = new Set(questions.map((q) => q.id));
  const answers: ShareAnswer[] = [];
  let total = 0;
  for (const r of raw) {
    if (!known.has(r.questionId)) return { ok: false, reason: "unknown_question" };
    const text = r.text.replace(/\r\n/g, "\n").trim();
    if (!text) continue;
    total += text.length;
    if (text.length > MAX_ANSWER_CHARS || total > MAX_TOTAL_ANSWER_CHARS) return { ok: false, reason: "too_long" };
    answers.push({ questionId: r.questionId, text });
  }
  return answers.length ? { ok: true, answers } : { ok: false, reason: "empty" };
}

export const CLIENT_LINK_SPEAKER = "Client (link)";
/** The question line before each answer, so a bare "15 Jan" is read as the answer to that question. Always the freelancer. */
export const ME_LINK_SPEAKER = "You (link)";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Turns link answers into a pasted chat the engine reads like any other reply: each answer is the question (from you)
 * followed by the client's own words, so every quote stays exactly what the client typed.
 */
export function answersToPaste(questions: ShareQuestion[], answers: ShareAnswer[], at: Date): string {
  const stamp = `${pad(at.getUTCDate())}/${pad(at.getUTCMonth() + 1)}/${at.getUTCFullYear()}, ${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}:${pad(at.getUTCSeconds())}`;
  const byId = new Map(questions.map((q) => [q.id, q]));
  return answers
    .map((a) => {
      const q = byId.get(a.questionId);
      const body = a.text.replace(/\n+/g, " ").trim();
      const ask = q ? `[${stamp}] ${ME_LINK_SPEAKER}: ${q.text}\n` : "";
      return `${ask}[${stamp}] ${CLIENT_LINK_SPEAKER}: ${body}`;
    })
    .join("\n");
}

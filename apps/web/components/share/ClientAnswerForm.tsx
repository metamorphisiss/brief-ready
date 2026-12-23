"use client";

import { useState } from "react";
import { MAX_ANSWER_CHARS, MAX_TOTAL_ANSWER_CHARS } from "@/lib/engine";

const TONES = ["bg-white/50", "bg-lavender/15", "bg-white/50"];

export function ClientAnswerForm({ token, questions }: { token: string; questions: { id: string; label: string; text: string }[] }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const trimmedAnswers = questions.map((q) => ({ questionId: q.id, text: (vals[q.id] ?? "").trim() })).filter((a) => a.text);
  const filled = trimmedAnswers.length;
  const totalChars = trimmedAnswers.reduce((sum, a) => sum + a.text.length, 0);

  async function submit() {
    if (totalChars > MAX_TOTAL_ANSWER_CHARS) {
      setError(`Your answers are too long together (max ${MAX_TOTAL_ANSWER_CHARS.toLocaleString()} characters total). Please shorten them.`);
      setState("error");
      return;
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/share/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, website, answers: trimmedAnswers }),
      });
      const body = (await res.json()) as { ok: boolean; reason?: string };
      if (body.ok) return setState("done");
      setError(
        body.reason === "rate_limited" ? "You have sent a lot of answers. Please try again later."
        : body.reason === "too_long" ? `Your answers exceed the limit (${MAX_ANSWER_CHARS.toLocaleString()} per answer, ${MAX_TOTAL_ANSWER_CHARS.toLocaleString()} total). Please shorten them.`
        : body.reason === "missing" ? "This link doesn't exist or is no longer available."
        : body.reason === "expired" || body.reason === "revoked" ? "This link is no longer active."
        : "That didn't go through. Please try again.",
      );
      setState("error");
    } catch {
      setError("No connection. Please try again.");
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="mt-8 rounded-panel bg-lavender/15 p-8 text-center">
        <h2 className="font-display text-3xl font-bold tracking-tight">Thank you</h2>
        <p className="mt-2 text-[1.0625rem]">Your answers were sent. You can close this page.</p>
      </div>
    );
  }

  return (
    <form
      className="mt-6 flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {questions.map((q, i) => (
        <div key={q.id} className={`rounded-card border border-ink/15 p-4 ${TONES[i % TONES.length]}`}>
          <label htmlFor={`a-${q.id}`} className="block text-[1.0625rem] font-semibold">{q.text}</label>
          <textarea
            id={`a-${q.id}`}
            value={vals[q.id] ?? ""}
            onChange={(e) => setVals((v) => ({ ...v, [q.id]: e.target.value }))}
            rows={3}
            maxLength={MAX_ANSWER_CHARS}
            className="mt-2 w-full rounded-btn border border-ink/25 bg-white/80 p-3 text-[1.0625rem] focus-visible:border-ink"
          />
        </div>
      ))}
      {/* honeypot: hidden from people */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[624.9375rem] h-0 w-0 opacity-0" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
      {error ? <p role="alert" className="text-[1rem] font-semibold text-watermelon-text">{error}</p> : null}
      <button
        type="submit"
        disabled={filled === 0 || state === "sending"}
        className="min-h-12 rounded-btn bg-watermelon px-6 text-[1.0625rem] font-semibold text-ink disabled:opacity-50"
      >
        {state === "sending" ? "Sending…" : `Send ${filled || ""} ${filled === 1 ? "answer" : "answers"}`.replace("  ", " ")}
      </button>
    </form>
  );
}

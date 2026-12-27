"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import {
  draftMessage, mailtoLink, openQuestions, parseContact, questionText, topicCounts, whatsappLink, MAX_QUESTIONS, TOPICS,
  type Analysis, type Channel, type MessageTone, type TopicId,
} from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import { logDraft, type Project } from "@/lib/projects";
import { setPrefs, usePrefs } from "@/lib/prefs";

const CHANNELS: { id: Channel; label: string }[] = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Email" },
  { id: "slack", label: "Slack" },
];
const TONES: { id: MessageTone; label: string }[] = [
  { id: "friendly", label: "Friendly" },
  { id: "neutral", label: "Neutral" },
  { id: "formal", label: "Formal" },
];

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[0.9375rem] text-ink";
const pill = (on: boolean) =>
  cn("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-semibold transition-colors", on ? "border-watermelon bg-watermelon text-ink" : "border-ink/25 bg-card hover:border-ink");

/**
 * Ask the client: the open questions on the left, the message on the right. Copy one question on
 * its own, or tick several and copy them together. Every button stays usable after copying.
 */
export function AskAbout({ project, analysis, defaultTopic }: { project: Project; analysis: Analysis; defaultTopic?: TopicId }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const counts = topicCounts(analysis);
  // default to the topic with the most blocking gaps
  const busiest = (TOPICS.filter((t) => t !== "Meet") as Exclude<TopicId, "Meet">[]).reduce((a, b) => (counts[b] > counts[a] ? b : a), "Payment" as Exclude<TopicId, "Meet">);
  const [picked, setPicked] = useState<TopicId | null>(defaultTopic ?? null);
  const topic = picked ?? busiest;
  // null until the user ticks something: then the first few open questions
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [replyBy, setReplyBy] = useState("");
  const [slotA, setSlotA] = useState("");
  const [slotB, setSlotB] = useState("");
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  /** Which button just copied, for its "Copied" label. */
  const [flash, setFlash] = useState<string | null>(null);

  const questions = topic === "Meet" ? [] : openQuestions(analysis, topic);
  const ids = questions.map((n) => n.id);
  const kept = chosen?.filter((id) => ids.includes(id));
  // answers can close every ticked question; fall back rather than leave the panel stuck
  const selected = !kept || (chosen!.length > 0 && kept.length === 0) ? ids.slice(0, MAX_QUESTIONS[prefs.channel]) : kept;
  const toggle = (id: string) => setChosen(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const options = {
    topic,
    channel: prefs.channel,
    tone: prefs.tone,
    clientName: project.clientName,
    myName: prefs.myName || undefined,
    projectName: project.name,
    replyBy: replyBy.trim() || undefined,
    slots: [slotA.trim(), slotB.trim()] as [string, string],
  };
  const draft = draftMessage(analysis, { ...options, only: topic === "Meet" ? undefined : selected });
  // the user's own tweaks stick until the generated draft changes
  const text = edited && edited.base === draft.text ? edited.text : draft.text;

  const contact = parseContact(project.contact);
  const wa = prefs.channel === "whatsapp" ? whatsappLink(contact.phone, text) : null;
  const mail = prefs.channel === "email" ? mailtoLink(contact.email, draft.subject ?? "", text) : null;

  function record(message: string) {
    // copying the same message again is not a new draft
    if (project.drafts?.some((d) => !d.sentAt && d.topic === topic && d.channel === prefs.channel && d.text === message)) return;
    logDraft(project.id, { topic, channel: prefs.channel, text: message });
  }

  async function copy(button: string, message: string, subject?: string) {
    const ok = await copyText(subject ? `Subject: ${subject}\n\n${message}` : message);
    toast(ok ? "Copied. Saved to Messages." : "Could not copy. Select the text and copy it yourself.");
    if (!ok) return;
    record(message);
    setFlash(button);
    setTimeout(() => setFlash((f) => (f === button ? null : f)), 1600);
  }

  function copyOne(id: string) {
    const one = draftMessage(analysis, { ...options, only: [id] });
    void copy(id, one.text, one.subject);
  }

  return (
    <Card tone="plain" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonoLabel tone="watermelon">Ask the client</MonoLabel>
        <div className="flex flex-wrap items-center gap-2">
          <span role="radiogroup" aria-label="Send by" className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={prefs.channel === c.id} onClick={() => setPrefs({ channel: c.id })} className={pill(prefs.channel === c.id)}>
                {c.label}
              </button>
            ))}
          </span>
          <select aria-label="Tone" value={prefs.tone} onChange={(e) => setPrefs({ tone: e.target.value as MessageTone })} className={field}>
            {TONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
      </div>

      <div role="group" aria-label="Topic" className="flex flex-wrap gap-2 border-t border-line pt-4">
        {TOPICS.map((t) => {
          const n = t === "Meet" ? 0 : counts[t];
          return (
            <button key={t} type="button" aria-pressed={topic === t} onClick={() => { setPicked(t); setChosen(null); }} className={pill(topic === t)}>
              {t}
              {n > 0 ? <span aria-label={`${n} open`} className="grid min-w-6 place-items-center rounded-full bg-ink px-1 text-[0.875rem] text-on-dark">{n}</span> : null}
            </button>
          );
        })}
      </div>

      {topic !== "Meet" && questions.length === 0 ? (
        <p className="rounded-btn bg-white/70 p-4">
          Nothing left to ask about {topic.toLowerCase()}. Everything that blocks the quote here is settled.
        </p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {topic === "Meet" ? (
            <div className="flex flex-col gap-3">
              <p className="mono-label">Times that suit you</p>
              <label className="flex flex-col gap-1 text-[0.875rem] text-mute">
                First time
                <input value={slotA} onChange={(e) => setSlotA(e.target.value)} placeholder="Tue 5 pm" className={field} />
              </label>
              <label className="flex flex-col gap-1 text-[0.875rem] text-mute">
                Second time
                <input value={slotB} onChange={(e) => setSlotB(e.target.value)} placeholder="Thu 11 am" className={field} />
              </label>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="mono-label">Tick what to ask, or copy one on its own</p>
              <ul className="flex flex-col gap-2">
                {questions.map((n) => {
                  const on = selected.includes(n.id);
                  return (
                    <li key={n.id} className={cn("flex flex-wrap items-center gap-3 rounded-btn border p-3", on ? "border-ink bg-white" : "border-ink/20 bg-white/50")}>
                      <label className="flex min-w-0 flex-1 basis-56 cursor-pointer items-start gap-3">
                        <input type="checkbox" checked={on} onChange={() => toggle(n.id)} className="mt-1 size-5 shrink-0 accent-[var(--lavender-text)]" />
                        <span>
                          <span className="block text-[1rem] font-semibold">{n.label}</span>
                          <span className="block text-[0.9375rem] text-mute">{questionText(n, prefs.channel)}</span>
                        </span>
                      </label>
                      <Button variant="outline" size="sm" onClick={() => copyOne(n.id)}>
                        {flash === n.id ? "Copied ✓" : "Copy this"}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <p className="mono-label">Your message</p>
            {draft.empty ? (
              <p className="rounded-btn border border-dashed border-ink/30 p-4 text-mute">Tick a question to write the message.</p>
            ) : (
              <>
                {draft.subject ? <p className="text-[0.875rem] text-mute">Subject: <span className="text-ink">{draft.subject}</span></p> : null}
                <textarea
                  aria-label="Message draft"
                  value={text}
                  onChange={(e) => setEdited({ base: draft.text, text: e.target.value })}
                  rows={Math.min(16, Math.max(8, text.split("\n").length + 1))}
                  className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1rem] leading-relaxed"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" onClick={() => void copy("message", text, draft.subject)}>
                    <CopyIcon width={16} height={16} />
                    {flash === "message" ? "Copied ✓" : "Copy message"}
                  </Button>
                  {wa ? (
                    <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => record(text)} className="inline-flex min-h-11 items-center rounded-btn border-[1.5px] border-ink/30 px-5 font-semibold hover:bg-ink/5">
                      Open in WhatsApp
                    </a>
                  ) : null}
                  {mail ? (
                    <a href={mail.href} onClick={() => record(text)} className="inline-flex min-h-11 items-center rounded-btn border-[1.5px] border-ink/30 px-5 font-semibold hover:bg-ink/5">
                      Open in email
                    </a>
                  ) : null}
                </div>
                {prefs.channel === "whatsapp" && !wa ? <p className="text-[0.875rem] text-mute">Add the client&apos;s phone number to the project to open WhatsApp directly.</p> : null}
                {prefs.channel === "email" && !mail ? <p className="text-[0.875rem] text-mute">Add the client&apos;s email to the project to open your mail app directly.</p> : null}
                {mail?.truncated ? <p role="status" className="text-[0.875rem] text-mute">The email link is cut to about 1,800 characters. Use Copy message for the full text.</p> : null}
                <div className="flex flex-wrap gap-3">
                  {topic !== "Meet" ? (
                    <label className="flex flex-1 basis-48 flex-col gap-1 text-[0.875rem] text-mute">
                      Reply by (optional)
                      <input value={replyBy} onChange={(e) => setReplyBy(e.target.value)} placeholder="Friday 19 Dec" className={field} />
                    </label>
                  ) : null}
                  {prefs.channel === "email" ? (
                    <label className="flex flex-1 basis-48 flex-col gap-1 text-[0.875rem] text-mute">
                      Your name (signs the email)
                      <input value={prefs.myName} onChange={(e) => setPrefs({ myName: e.target.value })} placeholder="Priya" className={field} />
                    </label>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DarkPanel, MonoLabel } from "@/components/ui/Card";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import {
  draftMessage, mailtoLink, parseContact, topicCounts, whatsappLink, TOPICS,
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

const field = "min-h-11 rounded-btn border border-on-dark/30 bg-ink-2 px-3 text-[0.9375rem] text-on-dark placeholder:text-on-dark-mute";

/** Ask about: pick a topic, get a ready message (at most 3 questions for chat, 5 for email), copy it or open it. */
export function AskAbout({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const counts = topicCounts(analysis);
  // default to the topic with the most blocking gaps
  const busiest = (TOPICS.filter((t) => t !== "Meet") as Exclude<TopicId, "Meet">[]).reduce((a, b) => (counts[b] > counts[a] ? b : a), "Payment" as Exclude<TopicId, "Meet">);
  const [picked, setPicked] = useState<TopicId | null>(null);
  const topic = picked ?? busiest;
  const [page, setPage] = useState(0);
  const [replyBy, setReplyBy] = useState("");
  const [slotA, setSlotA] = useState("");
  const [slotB, setSlotB] = useState("");
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [more, setMore] = useState(false);

  const draft = draftMessage(analysis, {
    topic,
    channel: prefs.channel,
    tone: prefs.tone,
    clientName: project.clientName,
    myName: prefs.myName || undefined,
    projectName: project.name,
    page,
    replyBy: replyBy.trim() || undefined,
    slots: [slotA.trim(), slotB.trim()],
  });
  // the user's own tweaks stick until the generated draft changes
  const text = edited && edited.base === draft.text ? edited.text : draft.text;

  const contact = parseContact(project.contact);
  const wa = prefs.channel === "whatsapp" ? whatsappLink(contact.phone, text) : null;
  const mail = prefs.channel === "email" ? mailtoLink(contact.email, draft.subject ?? "", text) : null;

  function record() {
    logDraft(project.id, { topic, channel: prefs.channel, text });
  }

  async function copy() {
    const full = prefs.channel === "email" && draft.subject ? `Subject: ${draft.subject}\n\n${text}` : text;
    const ok = await copyText(full);
    toast(ok ? "Copied. Saved to Messages." : "Could not copy. Select the text and copy it yourself.");
    if (ok) {
      record();
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  }

  const pick = (t: TopicId) => {
    setPicked(t);
    setPage(0);
  };

  return (
    <DarkPanel className="flex flex-col gap-4">
      <MonoLabel tone="watermelon">Ask about</MonoLabel>

      <div role="group" aria-label="Topic" className="flex flex-wrap gap-2">
        {TOPICS.map((t) => {
          const n = t === "Meet" ? 0 : counts[t];
          const on = topic === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => pick(t)}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-chip px-3 text-[0.9375rem] font-semibold transition-colors",
                on ? "bg-lemon text-ink" : "border border-on-dark/30 text-on-dark hover:bg-on-dark/10",
              )}
            >
              {t}
              {n > 0 ? (
                <span aria-label={`${n} open`} className={cn("grid min-w-5 place-items-center rounded-full px-1 text-[0.875rem]", on ? "bg-ink text-on-dark" : "bg-watermelon text-ink")}>
                  {n}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span role="radiogroup" aria-label="Channel" className="inline-flex overflow-hidden rounded-btn border border-on-dark/30">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={prefs.channel === c.id}
              onClick={() => { setPrefs({ channel: c.id }); setPage(0); }}
              className={cn("min-h-11 px-3 text-[0.9375rem] font-semibold", prefs.channel === c.id ? "bg-on-dark text-ink" : "text-on-dark hover:bg-on-dark/10")}
            >
              {c.label}
            </button>
          ))}
        </span>
        <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="min-h-11 rounded-btn px-2 text-[0.875rem] font-semibold underline underline-offset-4">
          {more ? "Fewer options" : "Options"}
        </button>
      </div>

      {more ? (
        <label className="inline-flex items-center gap-2 text-[0.9375rem]">
          <span className="text-on-dark-mute">Tone</span>
          <select value={prefs.tone} onChange={(e) => setPrefs({ tone: e.target.value as MessageTone })} className={field}>
            {TONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
      ) : null}

      {topic === "Meet" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-[0.875rem] text-on-dark-mute">
            First time that suits you
            <input value={slotA} onChange={(e) => setSlotA(e.target.value)} placeholder="Tue 5 pm" className={field} />
          </label>
          <label className="flex flex-col gap-1 text-[0.875rem] text-on-dark-mute">
            Second time
            <input value={slotB} onChange={(e) => setSlotB(e.target.value)} placeholder="Thu 11 am" className={field} />
          </label>
        </div>
      ) : !more ? null : (
        <label className="flex flex-col gap-1 text-[0.875rem] text-on-dark-mute">
          Reply by (optional)
          <input value={replyBy} onChange={(e) => setReplyBy(e.target.value)} placeholder="Friday 19 Dec" className={field} />
        </label>
      )}
      {prefs.channel === "email" ? (
        <label className="flex flex-col gap-1 text-[0.875rem] text-on-dark-mute">
          Your name (signs the email)
          <input value={prefs.myName} onChange={(e) => setPrefs({ myName: e.target.value })} placeholder="Priya" className={field} />
        </label>
      ) : null}

      {draft.empty ? (
        <p className="rounded-btn bg-on-dark/10 p-4 text-on-dark/90">
          Nothing left to ask about {topic.toLowerCase()}. Everything that blocks the quote here is settled.
        </p>
      ) : (
        <>
          {prefs.channel === "email" && draft.subject ? (
            <p className="text-[0.875rem] text-on-dark-mute">Subject: <span className="text-on-dark">{draft.subject}</span></p>
          ) : null}
          <label className="sr-only" htmlFor="draft-text">Message draft</label>
          <textarea
            id="draft-text"
            value={text}
            onChange={(e) => setEdited({ base: draft.text, text: e.target.value })}
            rows={Math.min(14, Math.max(6, text.split("\n").length + 1))}
            className="w-full resize-y rounded-btn bg-on-dark/10 p-4 text-[1rem] leading-relaxed text-on-dark focus-visible:outline-lavender"
          />
          {draft.remaining > 0 ? (
            <p className="flex flex-wrap items-center gap-3 text-[0.875rem] text-on-dark-mute">
              {draft.remaining} more {draft.remaining === 1 ? "question" : "questions"} for the next message.
              <button type="button" onClick={() => setPage((p) => p + 1)} className="min-h-9 rounded-btn font-semibold text-lemon underline underline-offset-4">
                Next up
              </button>
            </p>
          ) : page > 0 ? (
            <button type="button" onClick={() => setPage(0)} className="min-h-9 self-start text-[0.875rem] font-semibold text-lemon underline underline-offset-4">
              Back to the first batch
            </button>
          ) : null}
          {page > 0 && draft.remaining > 0 ? (
            <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} className="min-h-9 self-start text-[0.875rem] font-semibold text-lemon underline underline-offset-4">
              Previous batch
            </button>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={copy}>
              <CopyIcon width={16} height={16} />
              {copied ? "Copied" : "Copy"}
            </Button>
            {prefs.channel === "whatsapp" ? (
              wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" onClick={record} className="inline-flex min-h-11 items-center rounded-btn border-[1.5px] border-on-dark/40 px-5 font-semibold hover:bg-on-dark/10">
                  Open in WhatsApp
                </a>
              ) : (
                <span className="text-[0.875rem] text-on-dark-mute">Add a phone number to the project to open WhatsApp. Copy works now.</span>
              )
            ) : null}
            {prefs.channel === "email" ? (
              mail ? (
                <a href={mail.href} onClick={record} className="inline-flex min-h-11 items-center rounded-btn border-[1.5px] border-on-dark/40 px-5 font-semibold hover:bg-on-dark/10">
                  Open in email
                </a>
              ) : (
                <span className="text-[0.875rem] text-on-dark-mute">Add an email address to the project to open your mail app. Copy works now.</span>
              )
            ) : null}
            {prefs.channel === "slack" ? <span className="text-[0.875rem] text-on-dark-mute">Slack is copy only.</span> : null}
          </div>
          {mail?.truncated ? (
            <p role="status" className="text-[0.875rem] text-lemon">The email link is cut to about 1,800 characters. Use Copy to get the full text.</p>
          ) : null}
        </>
      )}
    </DarkPanel>
  );
}

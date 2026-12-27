"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { MonoLabel } from "@/components/ui/Card";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import type { AiProblem, AiResult } from "@/lib/ai/negotiate";
import { useAiPrefs } from "@/lib/ai/prefs";
import { copyText } from "@/lib/clipboard";
import { fillGaps, mailtoLink, parseContact, whatsappLink, type Channel, type Gap, type MessageTone, type ReplyLanguage, type Topic } from "@/lib/engine";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { logDraft, type Project } from "@/lib/projects";

export const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[0.9375rem]";

const PROBLEM: Record<AiProblem, string> = {
  off: "AI is off in Settings.",
  leak: "Nothing was sent, because a name or contact could still be seen after hiding.",
  user_cap: "You have used today's free AI help.",
  no_links: "No AI is set up yet.",
  unauthorized: "Please sign in again to use AI.",
  unavailable: "The AI is busy right now.",
  unusable: "The AI's reply broke a rule, such as having a price of its own, so it was thrown away.",
};

export function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-5 first:border-0 first:pt-0">
      <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

export function AiHelp({ reason, instead }: { reason: AiProblem | null; instead: string }) {
  return reason ? (
    <p role="status" className="rounded-btn border border-watermelon p-3 text-[0.9375rem]">
      {PROBLEM[reason]} {instead}{" "}
      {["off", "no_links", "user_cap"].includes(reason) ? <Link href="/settings" className="font-semibold underline underline-offset-4">AI settings</Link> : null}
    </p>
  ) : null;
}

interface ReplyBoxProps {
  project: Project;
  topic: Topic;
  subject: string;
  /** Changes when the reply has to say something else. A reply written for another key is dropped. */
  about: string;
  /** The reply to use without AI, with its gaps open. */
  readyMade: string;
  values: Partial<Record<Gap, string>>;
  language: ReplyLanguage;
  onLanguage: (l: ReplyLanguage) => void;
  write: (change: { tweak?: string; previous?: string }) => Promise<AiResult<string>>;
}

/** The reply, ready to copy. The app fills in every price and date; the AI only words it. */
export function ReplyBox({ project, topic, subject, about, readyMade, values, language, onLanguage, write }: ReplyBoxProps) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const ai = useAiPrefs();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AiProblem | null>(null);
  const [tweak, setTweak] = useState("");
  const [written, setWritten] = useState<{ about: string; text: string } | null>(null);
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);

  const draft = written?.about === about ? written.text : readyMade;
  const base = fillGaps(draft, values);
  const text = edited?.base === base ? edited.text : base;
  const to = parseContact(project.contact);
  const wa = prefs.channel === "whatsapp" ? whatsappLink(to.phone, text) : null;
  const mail = prefs.channel === "email" ? mailtoLink(to.email, subject, text) : null;

  async function run(how?: string) {
    setBusy(true);
    setProblem(null);
    // put the gaps back into what is on screen, so changes made by hand survive; a number typed by hand cannot be sent
    let previous = text;
    for (const [g, v] of Object.entries(values)) previous = previous.split(v).join(`[${g}]`);
    if (/\d/.test(previous)) previous = draft;
    const r = await write(how ? { tweak: how, previous } : {});
    setBusy(false);
    if (!r.ok) return setProblem(r.reason);
    setWritten({ about, text: r.value });
    setEdited(null);
    setTweak("");
  }

  const log = () => logDraft(project.id, { topic, channel: prefs.channel, text });
  async function copy() {
    const ok = await copyText(prefs.channel === "email" ? `Subject: ${subject}\n\n${text}` : text);
    if (ok) log();
    toast(ok ? "Reply copied" : "Could not copy. Select the text and copy it yourself.");
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Language" value={language} onChange={(e) => onLanguage(e.target.value as ReplyLanguage)} className={field}>
          <option value="english">English</option>
          <option value="hinglish">Hinglish</option>
        </select>
        <select aria-label="Tone" value={prefs.tone} onChange={(e) => setPrefs({ tone: e.target.value as MessageTone })} className={field}>
          <option value="friendly">Friendly</option>
          <option value="neutral">Neutral</option>
          <option value="formal">Formal</option>
        </select>
        <select aria-label="Channel" value={prefs.channel} onChange={(e) => setPrefs({ channel: e.target.value as Channel })} className={field}>
          <option value="whatsapp">WhatsApp</option>
          <option value="email">Email</option>
          <option value="slack">Slack</option>
        </select>
        {ai.mode === "off" ? null : <Button variant="dark" disabled={busy} onClick={() => run()}>{busy ? "Writing…" : "Write it with AI"}</Button>}
      </div>
      <AiHelp reason={problem} instead="The reply below still works." />
      <MonoLabel>{text !== base ? "Your version" : written?.about === about ? "Written by AI, prices by the app" : "Ready-made reply"}</MonoLabel>
      <textarea aria-label="Your reply" value={text} onChange={(e) => setEdited({ base, text: e.target.value })} rows={Math.min(12, text.split("\n").length + 3)}
        className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1rem] leading-relaxed" />
      {ai.mode === "off" ? null : (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (tweak.trim() && !busy) void run(tweak.trim()); }}>
          {["Softer", "Shorter", "Firmer"].map((t) => <Button key={t} variant="outline" size="sm" disabled={busy} onClick={() => run(t.toLowerCase())}>{t}</Button>)}
          <input aria-label="Tell the AI what to change" placeholder="Or say what to change" maxLength={200} value={tweak} onChange={(e) => setTweak(e.target.value)} className={field + " min-w-0 flex-1"} />
          <Button type="submit" variant="outline" size="sm" disabled={!tweak.trim() || busy}>Change it</Button>
        </form>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="dark" onClick={() => void copy()}><CopyIcon width={16} height={16} />Copy reply</Button>
        {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" onClick={log} className={buttonClasses("outline")}>Open in WhatsApp</a> : null}
        {mail ? <a href={mail.href} onClick={log} className={buttonClasses("outline")}>Open in email</a> : null}
      </div>
      <p className="text-[0.875rem] text-mute">Nothing is sent for you.</p>
    </>
  );
}

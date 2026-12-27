"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { MonoLabel } from "@/components/ui/Card";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import type { Channel, MessageTone, Quote } from "@/lib/engine";
import { setPrefs, usePrefs } from "@/lib/prefs";
import type { Project } from "@/lib/projects";
import { quoteMessage, type QuoteMessageInput } from "@/lib/quoteMessage";

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[0.9375rem]";

/** A ready-written message to send with a quote. */
export function QuoteMessages({ project, q }: { project: Project; q: Quote }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);

  const input: QuoteMessageInput = {
    q,
    clientName: project.clientName,
    subjectName: project.id === "draft" ? "your project" : project.name,
    tone: prefs.tone,
    channel: prefs.channel,
    depositPct: (project.quote?.locked?.settings ?? prefs.quote).depositPct,
    myName: prefs.myName || undefined,
  };
  const draft = quoteMessage(input);
  // the user's own tweaks stay until the generated message changes
  const text = edited && edited.base === draft.text ? edited.text : draft.text;

  async function copy() {
    const ok = await copyText(draft.subject ? `Subject: ${draft.subject}\n\n${text}` : text);
    toast(ok ? "Message copied" : "Could not copy. Select the text and copy it yourself.");
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <MonoLabel>Message</MonoLabel>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Channel" value={prefs.channel} onChange={(e) => setPrefs({ channel: e.target.value as Channel })} className={field}>
          <option value="whatsapp">WhatsApp</option>
          <option value="email">Email</option>
          <option value="slack">Slack</option>
        </select>
        <select aria-label="Tone" value={prefs.tone} onChange={(e) => setPrefs({ tone: e.target.value as MessageTone })} className={field}>
          <option value="friendly">Friendly</option>
          <option value="neutral">Neutral</option>
          <option value="formal">Formal</option>
        </select>
      </div>
      {draft.subject ? <p className="text-[0.875rem] text-mute">Subject: {draft.subject}</p> : null}
      <textarea
        aria-label="Message draft"
        value={text}
        onChange={(e) => setEdited({ base: draft.text, text: e.target.value })}
        rows={Math.min(16, text.split("\n").length + 1)}
        className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1rem] leading-relaxed"
      />
      <Button variant="dark" className="self-start" onClick={copy}>
        <CopyIcon width={16} height={16} />
        Copy message
      </Button>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { CopyIcon } from "@/components/ui/icons";
import { copyText } from "@/lib/clipboard";
import { mailtoLink, parseContact, whatsappLink, type Channel, type MessageTone } from "@/lib/engine";
import { setPrefs, usePrefs } from "@/lib/prefs";
import type { MessageBase, WrittenMessage } from "@/lib/quoteMessage";

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[0.9375rem]";

/** A ready-written message to check, change, and send yourself. The app never sends it. Mount it only while it is open. */
export function MessageSheet({
  title, clientName, subjectName, contact, write, onUsed, onSent, onClose,
}: {
  title: string;
  clientName: string;
  subjectName: string;
  contact: string;
  write: (base: MessageBase) => WrittenMessage;
  /** Copied, or opened in WhatsApp or email. */
  onUsed?: (text: string, channel: Channel) => void;
  onSent: (text: string, channel: Channel) => void;
  onClose: () => void;
}) {
  const prefs = usePrefs();
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  const draft = write({ clientName, subjectName, tone: prefs.tone, channel: prefs.channel, myName: prefs.myName || undefined });
  // the user's own tweaks stay until the generated message changes
  const text = edited && edited.base === draft.text ? edited.text : draft.text;
  const to = parseContact(contact);
  const wa = prefs.channel === "whatsapp" ? whatsappLink(to.phone, text) : null;
  const mail = prefs.channel === "email" ? mailtoLink(to.email, draft.subject ?? "", text) : null;
  const used = () => onUsed?.(text, prefs.channel);

  async function copy() {
    const ok = await copyText(draft.subject ? `Subject: ${draft.subject}\n\n${text}` : text);
    setCopied(ok ? "yes" : "failed");
    if (ok) used();
  }

  return (
    <Dialog open onClose={onClose} title={title} wide>
      <div className="flex flex-col gap-4">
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
          aria-label="Message"
          value={text}
          onChange={(e) => { setEdited({ base: draft.text, text: e.target.value }); setCopied(null); }}
          rows={Math.min(14, text.split("\n").length + 2)}
          className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1rem] leading-relaxed"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="dark" onClick={copy}><CopyIcon width={16} height={16} />{copied === "yes" ? "Copied" : "Copy message"}</Button>
          {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" onClick={used} className={buttonClasses("outline")}>Open in WhatsApp</a> : null}
          {mail ? <a href={mail.href} onClick={used} className={buttonClasses("outline")}>Open in email</a> : null}
          <Button variant="outline" onClick={() => onSent(text, prefs.channel)}>I sent it</Button>
        </div>
        <p role="status" className="text-[0.875rem] text-mute">
          {copied === "failed" ? "Could not copy. Select the text and copy it yourself." : mail?.truncated ? "This is long for an email link, so the end may be cut. Copy it instead." : "Nothing is sent for you. Press “I sent it” once you have sent it."}
        </p>
      </div>
    </Dialog>
  );
}

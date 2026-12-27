"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { useToast } from "@/components/ui/Toast";
import { DEFAULT_EXPIRY_DAYS, MAX_SHARE_QUESTIONS, shareableQuestions, type Analysis } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { usePrefs } from "@/lib/prefs";
import { ingestSubmission, markShareInactive, setShare, type Project } from "@/lib/projects";
import { createShareLink } from "@/lib/share/client";
import { revokeShareLink } from "@/lib/share/revoke";

/** Create a client link: the client answers the open questions you pick on a plain page, no account needed. */
export function ShareCard({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const all = useMemo(() => shareableQuestions(analysis), [analysis]);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [days, setDays] = useState(DEFAULT_EXPIRY_DAYS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const share = project.share && !project.share.revoked && !project.share.inactiveReason ? project.share : null;
  const chosen = picked ?? new Set(all.slice(0, 5).map((q) => q.id));
  const url = share && typeof window !== "undefined" ? `${window.location.origin}/c/${share.token}` : "";

  async function create() {
    setBusy(true);
    setErr("");
    const questions = all.filter((q) => chosen.has(q.id)).slice(0, MAX_SHARE_QUESTIONS);
    try {
      const r = await createShareLink({ questions, fromName: prefs.myName ?? "", expiryDays: days });
      if (r.ok && r.token && r.ownerKey && r.expiresAt) {
        setShare(project.id, { token: r.token, ownerKey: r.ownerKey, expiresAt: r.expiresAt, questions, ingested: [] });
        toast("Client link created");
      } else setErr("Could not create the link. Try again.");
    } catch {
      setErr("Could not reach the server. Try again.");
    }
    setBusy(false);
  }

  async function revoke() {
    if (!share) return;
    setBusy(true);
    let late = 0;
    const off = await revokeShareLink(share.token, share.ownerKey, (subs) => {
      for (const s of subs) if (ingestSubmission(project.id, s)) late++;
    });
    setBusy(false);
    if (!off) {
      toast("Could not turn the link off, so it may still work. Try again.");
      return;
    }
    markShareInactive(project.id, share.token, "revoked");
    toast(late ? `Link turned off. ${late} last ${late === 1 ? "answer was" : "answers were"} saved first.` : "Link turned off");
  }

  return (
    <Section title="Client link" summary={share ? `${share.ingested.length} ${share.ingested.length === 1 ? "answer" : "answers"}` : "Let them answer"}>
      <div className="flex flex-col gap-4">
      {share ? (
        <>
          <p className="text-[0.9375rem]">
            Send this link. The client sees only the {share.questions.length} {share.questions.length === 1 ? "question" : "questions"} you chose, and their answers arrive here as their own words.
          </p>
          <div className="break-all rounded-btn border border-ink/20 bg-white/70 p-3 font-mono text-[0.875rem]">{url}</div>
          <p className="text-[0.875rem] text-mute">
            Expires {new Date(share.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {share.ingested.length} {share.ingested.length === 1 ? "answer" : "answers"} received
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="dark" onClick={() => void copyText(url).then((ok) => toast(ok ? "Link copied" : "Could not copy."))}>Copy link</Button>
            <Button variant="outline" disabled={busy} onClick={() => void revoke()}>Turn off link</Button>
          </div>
        </>
      ) : all.length === 0 ? (
        <p className="text-[0.9375rem]">Nothing is open right now, so there is nothing to ask.</p>
      ) : (
        <>
          <p className="text-[0.9375rem]">Pick what to ask. Only these questions are shown to the client, never notes, rates or other projects.</p>
          <ul className="flex max-h-60 flex-col gap-1 overflow-auto">
            {all.map((q) => (
              <li key={q.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-btn p-2 hover:bg-white/50">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-[var(--lavender-text)]"
                    checked={chosen.has(q.id)}
                    onChange={(e) => {
                      const next = new Set(chosen);
                      if (e.target.checked) next.add(q.id);
                      else next.delete(q.id);
                      setPicked(next);
                    }}
                  />
                  <span className="text-[0.9375rem]"><b>{q.label}.</b> <span className="text-mute">{q.text}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[0.9375rem]">
              Expires in
              <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="min-h-11 rounded-btn border border-ink/25 bg-white/70 px-2">
                {[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}
              </select>
            </label>
            <Button variant="primary" disabled={busy || chosen.size === 0} onClick={() => void create()}>Create client link</Button>
          </div>
          {err ? <p role="alert" className="text-[0.875rem] font-semibold text-watermelon-text">{err}</p> : null}
        </>
      )}
      </div>
    </Section>
  );
}

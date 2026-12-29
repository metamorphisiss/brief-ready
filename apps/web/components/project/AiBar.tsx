"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { prepareAiCheck, type Analysis, type NodeResult } from "@/lib/engine";
import { runAiCheck } from "@/lib/ai/client";
import { useAiPrefs, type AiPrefs } from "@/lib/ai/prefs";
import { setProjectAi, type Project } from "@/lib/projects";
import type { AiState } from "@/lib/useAnalysis";

export const aiDestination = (p: AiPrefs) =>
  p.mode === "hosted"
    ? "the free AI services our server uses" +
      (p.allowTraining
        ? " (may include providers that train on prompts, if enabled on the server)"
        : " (excluding providers that train on prompts)")
    : p.mode === "own"
      ? `your ${p.own.provider} account, straight from this browser (your key never reaches our server)`
      : `the model on your own computer at ${p.local.baseUrl}`;

/**
 * "Check with AI": shows exactly what would be sent (masked), sends it only when the user says so, and
 * never changes anything unless the quotes it returns are found, word for word, in the original.
 * `rules` is the rules-only analysis: the AI step always starts from it.
 */
export function AiBar({ project, rules, ai, unsure }: { project: Project; rules: Analysis; ai: AiState; unsure: NodeResult[] }) {
  const prefs = useAiPrefs();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  const ref = useMemo(() => new Date(project.pastes[0]?.at ?? 0), [project.pastes]);
  const ctx = useMemo(() => ({ clientName: project.clientName, ref }), [project.clientName, ref]);
  const prep = useMemo(() => prepareAiCheck(rules, ctx), [rules, ctx]);

  async function send() {
    setBusy(true);
    setOpen(false);
    setNote(null);
    const out = await runAiCheck(rules, ctx, prefs, Boolean(project.demo));
    setBusy(false);
    const r = out.result;
    if (r.status === "ok") {
      if (out.stored) setProjectAi(project.id, out.stored);
      const n = r.changed.length;
      const text = `Checked by ${r.provider.label}${r.provider.model !== "fixture" ? ` · ${r.provider.model}` : ""}. ${n === 0 ? "Nothing changed: every point stays as the rules read it." : `${n} ${n === 1 ? "point" : "points"} updated, each with a quote found in the original.`}`;
      setNote({ tone: "ok", text });
      toast(n === 0 ? "AI checked: nothing changed" : `AI updated ${n} ${n === 1 ? "point" : "points"}`);
      return;
    }
    if (r.status === "blocked") setNote({ tone: "warn", text: "Blocked: a name or number was still visible after masking, so nothing was sent." });
    else if (r.status === "nothing_to_check") setNote({ tone: "ok", text: "Nothing left for the AI to check." });
    else if (out.hostedReason === "user_cap") setNote({ tone: "warn", text: "You have used today's free AI checks. Your brief stays as it is. Add your own key in Settings to keep going." });
    else if (out.hostedReason === "no_links" || r.reason === "no_links")
      setNote({ tone: "warn", text: prefs.mode === "hosted" ? "No free AI provider is set up on this server yet, so your brief stays as it is." : "The AI could not be reached. Check your key and model in Settings. Your brief stays as it is." });
    else setNote({ tone: "warn", text: "AI is unavailable right now. Your brief stays as it is." });
  }

  let line: string;
  if (prefs.mode === "off") line = "AI is off. Your brief is read without AI, and nothing is guessed.";
  else if (busy) line = "Checking with AI…";
  else if (ai.status === "fresh" && ai.provider)
    line = `Checked by ${ai.provider.label}${ai.provider.model !== "fixture" ? ` · ${ai.provider.model}` : ""} · ${ai.changed.length} ${ai.changed.length === 1 ? "point" : "points"} updated`;
  else if (ai.status === "stale") line = "Your paste changed since the last AI check, so that result is not applied.";
  else if (ai.open > 0) line = `${ai.open} ${ai.open === 1 ? "detail is" : "details are"} still unclear or missing. AI can look for ${ai.open === 1 ? "it" : "them"} in the client's words.`;
  else line = "Nothing left for AI to check.";

  return (
    <Card tone="plain" className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 grow basis-full sm:basis-0">
        <p className="text-[0.9375rem]" aria-live="polite">
          {busy ? <span className="mr-2 inline-block size-2 animate-pulse rounded-full bg-watermelon" aria-hidden /> : null}
          {line}{" "}
          <Link href="/settings" className="font-semibold underline underline-offset-4">
            {prefs.mode === "hosted" ? "Free AI" : prefs.mode === "own" ? "My own key" : prefs.mode === "local" ? "Local model" : "Off"} · change
          </Link>
        </p>
        {unsure.length > 0 && !busy ? (
          <p role="status" className="mt-2 rounded-btn border border-watermelon bg-white/60 px-3 py-2 text-[0.9375rem]">
            <b>Not sure about {unsure.map((n) => n.label.toLowerCase()).join(", ")}.</b> Those words could mean something else.{" "}
            {prefs.mode === "off" ? "Turn AI on in Settings to have a model read them, or check them yourself." : "An AI model reads this better: press Check with AI."}
          </p>
        ) : null}
        {note && (note.tone === "warn" || ai.status !== "fresh") ? (
          <p role="status" className={"mt-1 text-[0.875rem] " + (note.tone === "warn" ? "text-watermelon-text" : "text-mute")}>{note.text}</p>
        ) : null}
      </div>
      {prefs.mode === "off" ? (
        <Link href="/settings" className="inline-flex min-h-11 items-center rounded-btn border border-ink/30 px-4 font-semibold hover:bg-ink/5">AI settings</Link>
      ) : (
        <Button variant="dark" disabled={busy || !prep.ok} onClick={() => setOpen(true)}>
          {ai.status === "fresh" ? "Check again" : "Check with AI"}
        </Button>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="What will be sent" wide>
        {prep.ok ? (
          <div className="flex flex-col gap-4">
            <p className="text-mute">
              Names, phone numbers, emails, amounts, dates and counts are replaced by tokens first. The rules already read the real values on your device.
              This goes to <b className="text-ink">{aiDestination(prefs)}</b>.
            </p>
            <div>
              <h3 className="mono-label">Messages ({prep.prepared.payload.messages.length})</h3>
              <ul className="mt-2 flex max-h-56 flex-col gap-1.5 overflow-auto panel-cream rounded-card border border-line p-3 text-[0.9375rem]">
                {prep.prepared.payload.messages.map((m) => (
                  <li key={m.id}><span className="font-semibold">{m.role}:</span> {m.text}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mono-label">Points to look for ({prep.prepared.payload.points.length})</h3>
              <p className="mt-1 text-[0.9375rem] text-mute">{prep.prepared.payload.points.map((p) => p.label).join(", ")}</p>
            </div>
            {prefs.mode === "hosted" && !prefs.allowTraining ? (
              <p className="text-[0.875rem] text-mute">Providers that may use free-tier content to improve their products are left out. You can change that in Settings.</p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={send}>Send and check</Button>
            </div>
          </div>
        ) : (
          <p className="text-mute">There is nothing to send.</p>
        )}
      </Dialog>
    </Card>
  );
}

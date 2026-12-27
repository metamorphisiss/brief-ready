"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PreviewSheet } from "@/components/project/PreviewSheet";
import { QuoteLines } from "@/components/project/QuoteLines";
import { QuoteMessages } from "@/components/project/QuoteMessages";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { accountKey } from "@/lib/account";
import { copyText } from "@/lib/clipboard";
import { iso } from "@/lib/earnings";
import { clean, defaultPlan, detectProjectType, detectSourceType, quoteToText, type SourceType } from "@/lib/engine";
import { inr, lockQuote, namedPages, quoteFor } from "@/lib/money";
import { usePrefs } from "@/lib/prefs";
import type { Project } from "@/lib/projects";
import { draftProject, projectFromQuote } from "@/lib/quoteDraft";
import { useAnalysis } from "@/lib/useAnalysis";
import { clientNameFromRoles } from "@/lib/whoIsWho";

/** The quote on screen, kept while the user visits another page (for this account only). */
let kept: { owner: string; draft: Project } | null = null;

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem]";

/** Price a client's message without starting a project. It becomes one when the client says yes. */
export function QuoteMaker() {
  const prefs = usePrefs();
  const owner = accountKey("quote");
  const [draft, setDraftState] = useState<Project | null>(() => (kept?.owner === owner ? kept.draft : null));
  const [text, setText] = useState(() => draft?.pastes[0].text ?? "");
  const [client, setClient] = useState(() => draft?.clientName ?? "");
  const [preview, setPreview] = useState(false);

  const setDraft = (next: Project | null) => {
    kept = next ? { owner, draft: next } : null;
    setDraftState(next);
  };

  const sourceType: SourceType = text.trim() ? detectSourceType(text) : "plain";
  const guessedClient = clientNameFromRoles(clean(text, { sourceType }).speakers, {}, prefs.myName);

  return (
    <div className="flex flex-col gap-6">
      <div className="pt-3">
        <h1 className="font-display text-[clamp(2.5rem,4.6vw,5.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
          New quote
        </h1>
        <p className="mt-2 text-[1.125rem] text-mute">Nothing is saved as a project until the client says yes.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card tone="lavender" className="flex flex-col gap-4">
          <label htmlFor="quote-paste" className="text-[0.9375rem] font-semibold">What did the client ask for?</label>
          <textarea
            id="quote-paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder="Paste their message here…"
            className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1.0625rem] leading-snug placeholder:text-mute/70 focus-visible:border-ink"
          />
          <Field label="Client name" value={client} onChange={(e) => setClient(e.target.value)} placeholder={guessedClient || "Rohan Mehta"} />
          <Button variant="primary" size="lg" disabled={!text.trim() || text.length > 20000} onClick={() => setPreview(true)}>
            Work out the price
          </Button>
        </Card>

        {draft ? (
          <DraftQuote draft={draft} onChange={setDraft} />
        ) : (
          <Card tone="plain" className="flex flex-col gap-3 self-stretch">
            <MonoLabel>Your quote</MonoLabel>
            <p className="text-[1rem] text-mute">Paste the message and the price appears here, line by line, with the working. Anything the client has not made clear is left out, not guessed.</p>
            <Link href="/settings" className="self-start font-semibold underline underline-offset-4">Change your rates</Link>
          </Card>
        )}
      </div>

      <PreviewSheet
        open={preview}
        text={text}
        sourceType={sourceType}
        knownRoles={{}}
        onCancel={() => setPreview(false)}
        onConfirm={(r) => {
          setPreview(false);
          const speakers = clean(r.text, { sourceType: r.sourceType, roles: r.roles, restore: r.restore }).speakers;
          setDraft(
            draftProject({
              name: "",
              clientName: client.trim() || clientNameFromRoles(speakers, r.roles, prefs.myName),
              projectType: detectProjectType(r.text),
              roles: r.roles,
              text: r.text,
              sourceType: r.sourceType,
              restore: r.restore.length ? r.restore : undefined,
            }),
          );
        }}
      />
    </div>
  );
}

function DraftQuote({ draft, onChange }: { draft: Project; onChange: (p: Project | null) => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const prefs = usePrefs();
  const { analysis } = useAnalysis(draft);
  const now = useMemo(() => new Date(), []);
  const q = useMemo(() => quoteFor(draft, analysis, prefs.quote, now), [draft, analysis, prefs.quote, now]);
  const pages = draft.quote?.pages ?? namedPages(analysis.evaluation);
  const rounds = draft.quote?.revisionRounds ?? prefs.quote.includedRevisions;
  const patch = (p: Partial<NonNullable<Project["quote"]>>) => onChange({ ...draft, quote: { ...draft.quote, ...p } });

  async function copy() {
    const ok = await copyText(quoteToText(q, { projectName: draft.clientName ? `${draft.clientName}'s project` : "Your project", clientName: draft.clientName }));
    toast(ok ? "Quote copied" : "Could not copy. Select the text and copy it yourself.");
  }

  function agreed() {
    const due = analysis.evaluation.byId["deadline.date"];
    const delivery = due?.state === "confirmed" && due.value && /^\d{4}-\d{2}-\d{2}$/.test(due.value) ? due.value : undefined;
    const id = projectFromQuote(draft, lockQuote(draft, analysis, prefs.quote, now), defaultPlan(q.total, prefs.quote.depositPct, delivery, iso(new Date())));
    onChange(null);
    toast("Project created with this quote and its payment plan.");
    router.push(`/p/${id}`);
  }

  return (
    <Card tone="plain" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonoLabel>Your quote</MonoLabel>
        <span className="font-display text-[2rem] font-bold tracking-tight">{inr(q.total)}</span>
      </div>
      {q.risk.blockers.length ? (
        <p className="rounded-btn bg-white/50 p-3 text-[0.9375rem]">
          <b>Still open: </b>{q.risk.blockers.join(", ")}. Ask about these before you agree to a price.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-[0.9375rem]">
          Pages to price
          <input type="number" min={0} value={pages} onChange={(e) => patch({ pages: num(e.target.value) })} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-[0.9375rem]">
          Rounds of changes the client expects
          <input type="number" min={0} value={rounds} onChange={(e) => patch({ revisionRounds: num(e.target.value) })} className={field} />
        </label>
      </div>
      <QuoteLines q={q} rounds={rounds} settings={prefs.quote} />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={copy}>Copy as text</Button>
        <Button variant="dark" onClick={agreed} disabled={q.total <= 0}>Client said yes → make it a project</Button>
        <Button variant="outline" onClick={() => onChange(null)}>Clear</Button>
        <Link href="/settings" className="font-semibold underline underline-offset-4">Change your rates</Link>
      </div>
      {q.total > 0 ? <QuoteMessages project={draft} q={q} /> : null}
    </Card>
  );
}

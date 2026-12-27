"use client";

import { useMemo, useState } from "react";
import { ExtraStrip } from "@/components/extras/ExtraSheet";
import { NegotiateStrip } from "@/components/negotiate/NegotiateSheet";
import { QuoteLines } from "@/components/project/QuoteLines";
import { QuoteMessages } from "@/components/project/QuoteMessages";
import { SettleSheet } from "@/components/project/SettleSheet";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Card, MonoLabel } from "@/components/ui/Card";
import { ChevronDownIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import { defaultPlan, looksLikePushback, milestoneState, planTotals, priceMilestones, quoteToText, stuckPoints, type Analysis, type Milestone, type PayStatus } from "@/lib/engine";
import { agreedExtras } from "@/lib/extras";
import { inr, liveQuoteFor, lockQuote, namedPages } from "@/lib/money";
import { replySince } from "@/lib/negotiate";
import { usePrefs } from "@/lib/prefs";
import { acceptQuote, newId, reviseQuote, sendQuote, setPlan, setQuote, type Project } from "@/lib/projects";

const RISK = {
  low: { label: "Low risk", cls: "bg-lavender text-ink" },
  medium: { label: "Medium risk", cls: "bg-lemon text-ink" },
  high: { label: "High risk", cls: "bg-watermelon text-ink" },
} as const;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem]";

/** Quote generator and payment plan. No AI: every number has its working beside it. */
export function QuoteCard({ project, analysis, defaultOpen = false }: { project: Project; analysis: Analysis; defaultOpen?: boolean }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const [open, setOpen] = useState(defaultOpen);
  const [warning, setWarning] = useState<"warn" | "ask" | null>(null);
  const now = useMemo(() => new Date(), []);
  const live = useMemo(() => liveQuoteFor(project, analysis, prefs.quote, now), [project, analysis, prefs.quote, now]);
  // once the client has the quote, its price and terms stay as they were; only what is still open keeps up with the brief
  const locked = project.quote?.locked;
  const q = locked ? { ...locked.quote, risk: live.risk } : live;
  const settings = locked?.settings ?? prefs.quote;
  const accepted = project.quote?.acceptedTotal !== undefined;
  const plan = project.plan ?? [];
  const t = planTotals(plan, today());
  const risk = RISK[q.risk.level];
  const pages = project.quote?.pages ?? namedPages(analysis.evaluation);
  const rounds = locked?.rounds ?? project.quote?.revisionRounds ?? prefs.quote.includedRevisions;
  const sentAt = !accepted ? project.quote?.sentAt : undefined;
  const changed = !!(locked?.cut?.length || locked?.quote.discount);
  const nudge = useMemo(() => looksLikePushback(replySince(project)), [project]);

  async function copy() {
    const ok = await copyText(quoteToText(q, { projectName: project.name, clientName: project.clientName }));
    toast(ok ? "Quote copied" : "Could not copy. Select the text and copy it yourself.");
  }

  // what decides when the rest gets paid, and how much that is
  const unsettled = stuckPoints(analysis.evaluation, "active");
  const rest = settings.depositPct >= 100 ? q.total : q.total - Math.round((q.total * settings.depositPct) / 100);

  function accept() {
    setWarning(null);
    const due = analysis.evaluation.byId["deadline.date"];
    const delivery = due?.state === "confirmed" && due.value && /^\d{4}-\d{2}-\d{2}$/.test(due.value) ? due.value : undefined;
    acceptQuote(project.id, lockQuote(project, analysis, prefs.quote, now), defaultPlan(q.total, settings.depositPct, locked?.deliverBy ?? delivery, today()));
    toast("Accepted. The project is Active and the payment plan is ready.");
  }

  const savePlan = (next: Milestone[]) => setPlan(project.id, priceMilestones(accepted ? project.quote!.acceptedTotal! : q.total, next));
  const patchRow = (id: string, patch: Partial<Milestone>) => savePlan(plan.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  return (
    <Card id="quote-card" tone="plain" className="@container flex scroll-mt-24 flex-col gap-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span className="flex flex-wrap items-center gap-3">
          <MonoLabel>Quote and payment plan</MonoLabel>
          <span className="font-display text-[1.375rem] font-bold tracking-tight">{inr(accepted ? project.quote!.acceptedTotal! + agreedExtras(project) : q.total)}</span>
          <span className={cn("rounded-chip px-2.5 py-1 text-[0.875rem] font-semibold", risk.cls)} title={q.risk.blockers.length ? `Still open: ${q.risk.blockers.join(", ")}` : "Everything is settled"}>
            {risk.label}
          </span>
          {accepted ? <span className="rounded-chip bg-ink px-2.5 py-1 text-[0.875rem] font-semibold text-on-dark">Accepted</span> : null}
        </span>
        <ChevronDownIcon width={20} height={20} className={cn("shrink-0 transition-transform", open && "rotate-180")} />
      </button>

      {sentAt && locked ? <NegotiateStrip project={project} locked={locked} nudge={nudge} /> : null}
      {accepted ? <ExtraStrip project={project} analysis={analysis} /> : null}

      {open ? (
        <div className="flex flex-col gap-5">
          {q.risk.level !== "low" ? (
            <p className="rounded-btn bg-white/50 p-3 text-[0.9375rem]">
              <b>{q.risk.settled} of {q.risk.total} settled.</b> Still open: {q.risk.blockers.join(", ")}. Anything the client has not confirmed is left out of the price below, not guessed.
            </p>
          ) : null}

          {!locked ? (
          <div className="grid items-end gap-3 @sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-[0.9375rem]">
              Pages to price
              <input type="number" min={0} value={pages} onChange={(e) => setQuote(project.id, { pages: num(e.target.value) })} className={field} />
            </label>
            <label className="flex flex-col gap-1 text-[0.9375rem]">
              Rounds of changes the client expects
              <input type="number" min={0} value={rounds} onChange={(e) => setQuote(project.id, { revisionRounds: num(e.target.value) })} className={field} />
            </label>
          </div>
          ) : null}

          <QuoteLines q={q} rounds={rounds} settings={settings} />

          {sentAt ? (
            <p className="rounded-btn bg-white/50 p-3 text-[0.9375rem]">
              {!locked
                ? "This was marked as sent before prices were kept, so it still follows your rates. Press Revise quote, check the price, then mark it as sent again."
                : changed
                  ? "This is the price you agreed to offer. Revise quote starts again from the brief and your rates, without the changes you made for the client."
                : live.total === q.total
                  ? "This is the price you sent. It stays the same if your rates or the dates change."
                  : `This is the price you sent. With today's brief and rates it would be ${inr(live.total)}. To change it, press Revise quote.`}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={copy}>Copy as text</Button>
            {!sentAt && !accepted ? <Button variant="outline" onClick={() => { sendQuote(project.id, lockQuote(project, analysis, prefs.quote, now)); toast("Marked as sent. This price is now kept, and counts as waiting on a reply."); }}>Mark quote as sent</Button> : null}
            {sentAt ? <span className="text-[0.9375rem] text-mute">Sent {new Date(sentAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span> : null}
            {sentAt ? <Button variant="outline" onClick={() => { reviseQuote(project.id); toast("You can change the quote again. Mark it as sent when the client has the new price."); }}>Revise quote</Button> : null}
            {!accepted ? <Button variant="dark" onClick={() => (unsettled.length ? setWarning("warn") : accept())} disabled={q.total <= 0}>Accept quote → Active</Button> : null}
          </div>

          {q.total > 0 && !accepted ? <QuoteMessages project={project} q={q} /> : null}

          {accepted ? (
            <div className="flex flex-col gap-3 border-t border-line pt-5">
              <MonoLabel>Payment plan</MonoLabel>
              <ul className="flex flex-col gap-3">
                {plan.map((m) => {
                  const st = milestoneState(m, today());
                  return (
                    <li key={m.id} className={cn("grid items-end gap-3 rounded-btn border p-3 @sm:grid-cols-2 @3xl:grid-cols-[1.2fr_5rem_6.875rem_9.375rem_8.125rem_auto]", st === "overdue" ? "border-watermelon bg-white/50" : "border-line bg-white/60")}>
                      <label className="flex flex-col gap-1 text-[0.875rem] text-mute">Row<input value={m.label} onChange={(e) => patchRow(m.id, { label: e.target.value })} className={cn(field, "text-ink")} /></label>
                      {m.fixed ? <p className="pb-2.5 text-[0.9375rem] font-semibold">Extra</p> : <label className="flex flex-col gap-1 text-[0.875rem] text-mute">%<input type="number" min={0} max={100} value={m.pct} onChange={(e) => patchRow(m.id, { pct: num(e.target.value) })} className={cn(field, "text-ink")} /></label>}
                      <p className="pb-2.5 text-[1.125rem] font-semibold">{inr(m.amount)}</p>
                      <label className="flex flex-col gap-1 text-[0.875rem] text-mute">Due<input type="date" value={m.due ?? ""} onChange={(e) => patchRow(m.id, { due: e.target.value || undefined })} className={cn(field, "text-ink")} /></label>
                      <label className="flex flex-col gap-1 text-[0.875rem] text-mute">
                        Status
                        <select
                          value={m.status}
                          onChange={(e) => patchRow(m.id, { status: e.target.value as PayStatus, paidAt: e.target.value === "paid" ? today() : undefined })}
                          className={cn(field, "text-ink")}
                        >
                          <option value="planned">Planned</option>
                          <option value="invoiced">Invoiced</option>
                          <option value="paid">Paid</option>
                        </select>
                      </label>
                      <span className="flex items-center gap-2 pb-1.5">
                        <span className={cn("rounded-chip px-2 py-1 text-[0.875rem] font-semibold", st === "overdue" ? "bg-watermelon text-ink" : st === "paid" ? "bg-lavender text-ink" : "bg-ink/10")}>{st === "overdue" ? "Overdue" : st[0].toUpperCase() + st.slice(1)}</span>
                        {/* an extra is undone where it was agreed, so the price and the payments never disagree */}
                        {m.fixed ? null : <button type="button" aria-label={`Remove ${m.label}`} onClick={() => savePlan(plan.filter((x) => x.id !== m.id))} className="min-h-9 px-2 text-[0.875rem] font-semibold text-mute underline underline-offset-4 hover:text-ink">Remove</button>}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="outline" size="sm" onClick={() => savePlan([...plan, { id: newId(), label: "Milestone", pct: 0, amount: 0, status: "planned" }])}>Add a row</Button>
                <p className="text-[0.9375rem] text-mute">
                  Paid {inr(t.paid)} · Waiting {inr(t.outstanding)}
                  {t.overdue ? <> · <b className="text-watermelon-text">Overdue {inr(t.overdue)}</b></> : null}
                </p>
              </div>
              {!t.balanced ? <p className="rounded-btn bg-lemon p-3 text-[0.9375rem]">The percentages should add up to 100. The last row takes whatever is left, so the amounts always match the total.</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {warning === "warn" ? (
        <Dialog open onClose={() => setWarning(null)} title="Settle this first?">
          <div className="flex flex-col gap-4">
            <p>{inr(rest)} could be held up later, because the client has not settled:</p>
            <ul className="list-disc pl-6 font-semibold">{unsettled.map((n) => <li key={n.id}>{n.label}</li>)}</ul>
            <div className="flex flex-wrap gap-3">
              <Button variant="dark" onClick={() => setWarning("ask")}>Ask the client</Button>
              <Button variant="outline" onClick={accept}>Accept anyway</Button>
            </div>
          </div>
        </Dialog>
      ) : null}
      {warning === "ask" ? <SettleSheet project={project} points={unsettled} onClose={() => setWarning(null)} /> : null}
    </Card>
  );
}

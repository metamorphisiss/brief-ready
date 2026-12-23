"use client";

import { useMemo, useState } from "react";
import { QuoteLines } from "@/components/project/QuoteLines";
import { QuoteMessages } from "@/components/project/QuoteMessages";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { ChevronDownIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import { defaultPlan, milestoneState, planTotals, priceMilestones, quoteToText, type Analysis, type Milestone, type PayStatus } from "@/lib/engine";
import { inr, namedPages, quoteFor } from "@/lib/money";
import { usePrefs } from "@/lib/prefs";
import { acceptQuote, newId, setPlan, setQuote, type Project } from "@/lib/projects";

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
export function QuoteCard({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const [open, setOpen] = useState(false);
  const now = useMemo(() => new Date(), []);
  const q = useMemo(() => quoteFor(project, analysis, prefs.quote, now), [project, analysis, prefs.quote, now]);
  const accepted = project.quote?.acceptedTotal !== undefined;
  const plan = project.plan ?? [];
  const t = planTotals(plan, today());
  const risk = RISK[q.risk.level];
  const pages = project.quote?.pages ?? namedPages(analysis.evaluation);
  const rounds = project.quote?.revisionRounds ?? prefs.quote.includedRevisions;

  async function copy() {
    const ok = await copyText(quoteToText(q, { projectName: project.name, clientName: project.clientName }));
    toast(ok ? "Quote copied" : "Could not copy. Select the text and copy it yourself.");
  }

  function accept() {
    const due = analysis.evaluation.byId["deadline.date"];
    const delivery = due?.state === "confirmed" && due.value && /^\d{4}-\d{2}-\d{2}$/.test(due.value) ? due.value : undefined;
    acceptQuote(project.id, q.total, defaultPlan(q.total, prefs.quote.depositPct, delivery));
    toast("Accepted. The project is Active and the payment plan is ready.");
  }

  const savePlan = (next: Milestone[]) => setPlan(project.id, priceMilestones(accepted ? project.quote!.acceptedTotal! : q.total, next));
  const patchRow = (id: string, patch: Partial<Milestone>) => savePlan(plan.map((m) => (m.id === id ? { ...m, ...patch } : m)));

  return (
    <Card tone="plain" className="@container flex flex-col gap-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span className="flex flex-wrap items-center gap-3">
          <MonoLabel>Quote and payment plan</MonoLabel>
          <span className="font-display text-[1.375rem] font-bold tracking-tight">{inr(accepted ? project.quote!.acceptedTotal! : q.total)}</span>
          <span className={cn("rounded-chip px-2.5 py-1 text-[0.875rem] font-semibold", risk.cls)} title={q.risk.blockers.length ? `Still open: ${q.risk.blockers.join(", ")}` : "Everything is settled"}>
            {risk.label}
          </span>
          {accepted ? <span className="rounded-chip bg-ink px-2.5 py-1 text-[0.875rem] font-semibold text-on-dark">Accepted</span> : null}
        </span>
        <ChevronDownIcon width={20} height={20} className={cn("shrink-0 transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="flex flex-col gap-5">
          {q.risk.level !== "low" ? (
            <p className="rounded-btn bg-white/50 p-3 text-[0.9375rem]">
              <b>{q.risk.settled} of {q.risk.total} settled.</b> Still open: {q.risk.blockers.join(", ")}. Anything the client has not confirmed is left out of the price below, not guessed.
            </p>
          ) : null}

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

          <QuoteLines q={q} rounds={rounds} settings={prefs.quote} />

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={copy}>Copy as text</Button>
            {!project.quote?.sentAt && !accepted ? <Button variant="outline" onClick={() => { setQuote(project.id, { sentAt: new Date().toISOString() }); toast("Marked as sent. It now counts as waiting on a reply."); }}>Mark quote as sent</Button> : null}
            {project.quote?.sentAt && !accepted ? <span className="text-[0.9375rem] text-mute">Sent {new Date(project.quote.sentAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span> : null}
            {!accepted ? <Button variant="dark" onClick={accept} disabled={q.total <= 0}>Accept quote → Active</Button> : null}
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
                      <label className="flex flex-col gap-1 text-[0.875rem] text-mute">%<input type="number" min={0} max={100} value={m.pct} onChange={(e) => patchRow(m.id, { pct: num(e.target.value) })} className={cn(field, "text-ink")} /></label>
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
                        <button type="button" aria-label={`Remove ${m.label}`} onClick={() => savePlan(plan.filter((x) => x.id !== m.id))} className="min-h-9 px-2 text-[0.875rem] font-semibold text-mute underline underline-offset-4 hover:text-ink">Remove</button>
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
    </Card>
  );
}

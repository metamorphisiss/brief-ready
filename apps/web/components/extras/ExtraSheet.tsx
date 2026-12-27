"use client";

import { useMemo, useState } from "react";
import { AiHelp, field, ReplyBox, Step } from "@/components/negotiate/ReplyBox";
import { aiDestination } from "@/components/project/AiBar";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { compareWork, writeExtraReply, type AiProblem } from "@/lib/ai/negotiate";
import { useAiPrefs } from "@/lib/ai/prefs";
import { cn } from "@/lib/cn";
import { addDays } from "@/lib/days";
import { iso } from "@/lib/earnings";
import { firstName, hideForReply, looksHinglish, PAGE, priceChoices, priceExtra, ROUND, type Analysis, type Deal, type ExtraAsk, type Gap, type ReplyLanguage } from "@/lib/engine";
import { readyExtraReply } from "@/lib/extraMessage";
import { agreedExtras, dealOf, deliveryDate, extraLabel, extraName, freeExtras, newMessages, noticed, readingAtAcceptance } from "@/lib/extras";
import { inr } from "@/lib/money";
import { usePrefs } from "@/lib/prefs";
import { agreeExtra, declineExtra, saveExtras, undoExtra, type Extra, type Project } from "@/lib/projects";

const day = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
const whole = (v: string) => Math.max(0, Math.round(Number(v)) || 0);

type Choice = "charge" | "time" | "free" | "included" | "skip";
const CHOICES: { id: Choice; label: string }[] = [
  { id: "charge", label: "Charge for it" },
  { id: "time", label: "No charge, but more time" },
  { id: "free", label: "Free this once" },
  { id: "included", label: "Already included" },
  { id: "skip", label: "Leave it out of the reply" },
];
const VERDICT = {
  new: { label: "Not in the deal", cls: "bg-watermelon" },
  included: { label: "Already included", cls: "bg-lavender" },
  not_sure: { label: "Not sure, you decide", cls: "bg-lemon" },
} as const;

interface Row {
  key: number;
  ask: ExtraAsk;
  mine: boolean;
  choice: Choice | null;
  /** A price typed by hand. Null follows the rates. */
  price: string | null;
  days: string;
}

let nextKey = 0;
const rowOf = (ask: ExtraAsk, mine = false): Row => ({ key: nextKey++, ask, mine, choice: ask.verdict === "new" ? "charge" : ask.verdict === "included" ? "included" : null, price: null, days: "" });

/** What they asked for beside what was agreed, a price from the accepted rates, and a reply. Mount it only while it is open. */
function ExtraSheet({ project, analysis, deal, first, onClose }: { project: Project; analysis: Analysis; deal: Deal; first: ExtraAsk[]; onClose: () => void }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const ai = useAiPrefs();
  const [openedAt] = useState(() => new Date());
  const [said, setSaid] = useState(() => newMessages(project));
  const [rows, setRows] = useState<Row[]>(() => first.map((a) => rowOf(a)));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AiProblem | null>(null);
  const [read, setRead] = useState<{ of: string; by: string; found: number } | null>(null);
  const [ownLanguage, setLanguage] = useState<ReplyLanguage | null>(null);
  const [mentionFree, setMentionFree] = useState(false);

  const settings = project.quote?.locked?.settings ?? prefs.quote;
  const kinds = useMemo(() => priceChoices(project.projectType), [project.projectType]);
  const people = useMemo(() => [project.clientName, prefs.myName, ...Object.keys(project.roles)], [project.clientName, prefs.myName, project.roles]);
  const language = ownLanguage ?? (looksHinglish(said) ? "hinglish" : "english");

  const priceOf = (r: Row) => priceExtra(settings, project.projectType, r.ask.priceId, r.ask.qty);
  const amountOf = (r: Row) => (r.price === null ? (priceOf(r)?.amount ?? 0) : whole(r.price));
  const missing = (r: Row): string | null =>
    r.choice === "skip" ? null
    : !r.ask.what.trim() ? "Say what it is."
    : r.choice === null ? "Choose what to do."
    : r.choice === "charge" && !amountOf(r) ? "Set a price."
    : r.choice === "time" && !whole(r.days) ? "Say how many more days it needs."
    : null;

  const used = rows.filter((r) => r.choice !== "skip");
  const ready = used.length > 0 && used.every((r) => !missing(r));
  const pick = (c: Choice) => used.filter((r) => r.choice === c);
  const daysOf = (r: Row) => (r.choice === "charge" || r.choice === "time" ? whole(r.days) : 0);
  const charge = pick("charge").reduce((t, r) => t + amountOf(r), 0);
  const days = used.reduce((t, r) => t + daysOf(r), 0);
  const today = iso(openedAt);
  const delivery = deliveryDate(project, analysis);
  const from = delivery && delivery > today ? delivery : today;
  const freeTotal = freeExtras(project) + pick("free").reduce((t, r) => t + amountOf(r), 0);

  const values: Partial<Record<Gap, string>> = {
    ...(firstName(project.clientName) ? { CLIENT: firstName(project.clientName) } : {}),
    ...(charge ? { EXTRA_PRICE: inr(charge) } : {}),
    ...(days && delivery ? { NEW_DATE: day(addDays(from, days)) } : {}),
    ...(days && !delivery ? { EXTRA_DAYS: language === "hinglish" ? `${days} din` : `${days} ${days === 1 ? "day" : "days"}` } : {}),
    ...(mentionFree && freeTotal ? { FREE_TOTAL: inr(freeTotal) } : {}),
    ...(prefs.channel === "email" && prefs.myName ? { MY_NAME: prefs.myName } : {}),
  };
  const names = (c: Choice) => pick(c).map((r) => extraName({ label: r.ask.what.trim(), priceId: r.choice === "included" ? undefined : r.ask.priceId, qty: r.ask.qty }, language));
  const input = { charge: names("charge"), time: names("time"), free: names("free"), included: names("included"), gaps: Object.keys(values) as Gap[], tone: prefs.tone, language, channel: prefs.channel };

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  async function compare() {
    setBusy(true);
    setProblem(null);
    const r = await compareWork(said, people, deal, kinds, ai);
    setBusy(false);
    if (!r.ok) return setProblem(r.reason);
    setRead({ of: said, by: r.by, found: r.value.length });
    setRows((rs) => [...r.value.map((a) => rowOf(a)), ...rs.filter((x) => x.mine)]);
  }

  function save() {
    const status = { charge: "asked", time: "asked", free: "free", included: "included" } as const;
    saveExtras(
      project.id,
      used.map((r) => ({
        label: extraLabel({ ...r.ask, priceId: r.choice === "included" ? undefined : r.ask.priceId }),
        quote: r.ask.quote || undefined,
        priceId: r.ask.priceId,
        qty: r.ask.qty,
        amount: r.choice === "charge" || r.choice === "free" ? amountOf(r) : 0,
        days: daysOf(r) || undefined,
        status: status[r.choice as keyof typeof status],
      })),
      openedAt.toISOString(),
    );
    toast(charge || days ? "Saved. Mark it here when the client says yes." : "Saved.");
    onClose();
  }

  return (
    <Dialog open onClose={onClose} title="Client asked for more" wide>
      <div className="flex flex-col gap-6">
        <Step title="1. What did they ask for?">
          <textarea aria-label="The client's message" value={said} onChange={(e) => { setSaid(e.target.value); setProblem(null); }} rows={3} maxLength={6000}
            placeholder="Paste their message, e.g. “ek gallery bhi laga dena”" className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-3 text-[1rem] leading-snug placeholder:text-mute/80" />
          {ai.mode === "off" ? null : <Button variant="dark" className="self-start" disabled={!said.trim() || busy} onClick={compare}>{busy ? "Comparing…" : "Compare with the deal"}</Button>}
          {said.trim() && ai.mode !== "off" ? (
            <details className="text-[0.875rem] text-mute">
              <summary className="cursor-pointer font-semibold">See what the AI gets</summary>
              <p className="mt-2 rounded-btn border border-line p-3 whitespace-pre-wrap text-ink">{hideForReply(said, people).text}</p>
              <p className="mt-2">Plus the list of what you agreed, with names and numbers hidden the same way, and any change you ask for. Your prices are never sent. It goes to {aiDestination(ai)}.</p>
            </details>
          ) : null}
          <AiHelp reason={problem} instead="You can still add what they asked for below." />
          {read?.of === said ? <p role="status" className="rounded-btn bg-lavender p-3 text-[0.9375rem]">{read.found ? `Read by ${read.by}. Check each one below, the AI can be wrong.` : `${read.by} found no request for work in this message.`}</p> : null}
          <details className="text-[0.9375rem]">
            <summary className="cursor-pointer font-semibold">Everything you agreed</summary>
            <ul className="mt-2 list-disc pl-5">{deal.items.map((x) => <li key={x.id}>{x.label}{x.said ? <span className="text-mute">: &ldquo;{x.said}&rdquo;</span> : null}</li>)}</ul>
            {deal.leftOut.length ? <p className="mt-2"><b>Left out:</b> {deal.leftOut.map((x) => x.label).join(", ")}</p> : null}
          </details>
        </Step>

        <Step title="2. What do you want to do?">
          <ul className="flex flex-col gap-4">
            {rows.map((r) => {
              const agreed = deal.items.find((x) => x.id === r.ask.agreedId);
              const priced = priceOf(r);
              const need = missing(r);
              const counted = r.ask.priceId === PAGE || r.ask.priceId === ROUND;
              return (
                <li key={r.key} className="flex flex-col gap-3 rounded-card border border-ink/25 bg-white/50 p-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1 text-[0.9375rem]">
                      What it is
                      <input value={r.ask.what} maxLength={80} placeholder="e.g. Logo design" onChange={(e) => patch(r.key, { ask: { ...r.ask, what: e.target.value } })} className={field} />
                    </label>
                    {r.mine ? <Button variant="outline" size="sm" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>Remove</Button>
                      : <span className={cn("rounded-chip px-2.5 py-1 text-[0.875rem] font-semibold", VERDICT[r.ask.verdict].cls)}>{VERDICT[r.ask.verdict].label}</span>}
                  </div>
                  {r.mine ? null : (
                    <div className="grid gap-3 text-[0.9375rem] sm:grid-cols-2">
                      <p className="rounded-btn border border-line p-3"><b className="block">They asked</b>&ldquo;{r.ask.quote}&rdquo;</p>
                      <p className="rounded-btn border border-line p-3"><b className="block">You agreed</b>{agreed ? <>{agreed.label}{agreed.said ? <>: &ldquo;{agreed.said}&rdquo;</> : null}</> : "Nothing like this."}</p>
                      {r.ask.why ? <p className="text-mute sm:col-span-2">{r.ask.why}</p> : null}
                    </div>
                  )}
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="flex flex-col gap-1 text-[0.9375rem]">
                      Your answer
                      <select value={r.choice ?? ""} onChange={(e) => patch(r.key, { choice: e.target.value as Choice })} className={field}>
                        {r.choice === null ? <option value="" disabled>Choose…</option> : null}
                        {CHOICES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    </label>
                    {r.choice === "charge" || r.choice === "free" ? (
                      <>
                        <label className="flex min-w-0 flex-col gap-1 text-[0.9375rem]">
                          Price it as
                          <select value={r.ask.priceId ?? ""} onChange={(e) => patch(r.key, { price: null, ask: { ...r.ask, priceId: e.target.value || undefined, qty: 1 } })} className={field + " max-w-full"}>
                            <option value="">Something else</option>
                            {kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                          </select>
                        </label>
                        {counted ? (
                          <label className="flex flex-col gap-1 text-[0.9375rem]">
                            How many
                            <input type="number" min={1} max={50} value={r.ask.qty} onChange={(e) => patch(r.key, { price: null, ask: { ...r.ask, qty: Math.min(50, Math.max(1, whole(e.target.value))) } })} className={field + " w-24"} />
                          </label>
                        ) : null}
                        <label className="flex flex-col gap-1 text-[0.9375rem]">
                          {r.choice === "free" ? "Would have cost (₹)" : "Price (₹)"}
                          <input type="number" min={0} value={r.price ?? priced?.amount ?? ""} onChange={(e) => patch(r.key, { price: e.target.value })} className={field + " w-36"} />
                        </label>
                      </>
                    ) : null}
                    {r.choice === "charge" || r.choice === "time" ? (
                      <label className="flex flex-col gap-1 text-[0.9375rem]">
                        {r.choice === "time" ? "More days" : "More days, if any"}
                        <input type="number" min={0} max={365} value={r.days} onChange={(e) => patch(r.key, { days: e.target.value })} className={field + " w-28"} />
                      </label>
                    ) : null}
                  </div>
                  {(r.choice === "charge" || r.choice === "free") && r.price === null && priced ? <p className="text-[0.875rem] text-mute">{priced.working}, from the rates in the quote they accepted.</p> : null}
                  {(r.choice === "charge" || r.choice === "free") && !priced ? <p className="text-[0.875rem] text-mute">Your rates do not cover this, so the price is yours to set.</p> : null}
                  {need ? <p className="text-[0.9375rem] font-semibold">{need}</p> : null}
                </li>
              );
            })}
          </ul>
          <Button variant="outline" className="self-start" onClick={() => setRows((rs) => [...rs, rowOf({ what: "", quote: "", verdict: "new", qty: 1 }, true)])}>{rows.length ? "Add something else" : "Add what they asked for"}</Button>
          {freeTotal ? (
            <label className="flex min-h-11 items-center gap-3 text-[0.9375rem]">
              <input type="checkbox" className="size-5" checked={mentionFree} onChange={(e) => setMentionFree(e.target.checked)} />
              Mention the {inr(freeTotal)} of extra work done free
            </label>
          ) : null}
        </Step>

        {ready ? (
          <>
            <Step title="3. Your reply">
              <ReplyBox project={project} topic="Features" subject={`About the extra work for ${project.name}`} about={JSON.stringify(input)} readyMade={readyExtraReply(input)} values={values}
                language={language} onLanguage={setLanguage} write={(change) => writeExtraReply({ ...input, ...change, message: said }, people, ai)} />
            </Step>
            <Step title="4. Keep a record">
              <p className="text-[0.9375rem]">{charge || days ? "Save this once you have sent the reply. The price and date only change when you mark that the client said yes." : "Save what you decided, so it is on record."}</p>
              <Button variant="primary" className="self-start" onClick={save}>Save</Button>
            </Step>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

const STATUS: Record<Extra["status"], string> = { asked: "Waiting for their yes", agreed: "Agreed", declined: "They said no", free: "Free", included: "Was included" };

/** Shown under an accepted quote: a nudge when new work turns up, every extra so far, and what you gave away. */
export function ExtraStrip({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const [open, setOpen] = useState(false);
  const settings = project.quote?.locked?.settings ?? prefs.quote;
  const before = useMemo(() => readingAtAcceptance(project), [project]);
  const deal = useMemo(() => (before ? dealOf(project, before, settings) : null), [project, before, settings]);
  const hints = useMemo(() => (before ? noticed(project, analysis, before, settings) : []), [project, analysis, before, settings]);
  if (!deal) return null;

  const extras = project.extras ?? [];
  const more = agreedExtras(project);
  const free = freeExtras(project);
  const moved = extras.some((x) => x.status === "agreed" && x.newDate) ? deliveryDate(project, analysis) : undefined;
  const paid = (x: Extra) => project.plan?.some((m) => m.id === `extra:${x.id}` && m.status === "paid");
  const link = "min-h-9 font-semibold underline underline-offset-4";

  return (
    <div className="flex flex-col gap-3">
      {hints.length ? (
        <div role="status" className="flex flex-col gap-1 rounded-btn bg-lemon p-3 text-[0.9375rem]">
          <p><b>This may not be in the deal:</b> {hints.map((h) => h.what.toLowerCase()).join(", ")}. Check before you say yes.</p>
          <button type="button" className={link + " self-start"} onClick={() => saveExtras(project.id, [], new Date().toISOString())}>It&rsquo;s fine, hide this</button>
        </div>
      ) : null}
      <Button variant={hints.length ? "primary" : "outline"} className="self-start" onClick={() => setOpen(true)}>Client asked for more</Button>
      {extras.length ? (
        <ul aria-label="Extra work" className="flex flex-col divide-y divide-line text-[0.9375rem]">
          {extras.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <span className="min-w-0"><b className="break-words">{x.label}</b> · {[x.amount ? inr(x.amount) : "", x.days ? `${x.days} more ${x.days === 1 ? "day" : "days"}` : "", STATUS[x.status]].filter(Boolean).join(" · ")}</span>
              <span className="flex flex-wrap items-center gap-4">
                {x.status === "asked" ? (
                  <>
                    <button type="button" className={link} onClick={() => { agreeExtra(project.id, x.id, iso(new Date()), deliveryDate(project, analysis)); toast(x.amount ? `Agreed. ${inr(x.amount)} is in the payment plan.` : "Agreed."); }}>They said yes</button>
                    <button type="button" className={link} onClick={() => declineExtra(project.id, x.id)}>They said no</button>
                  </>
                ) : null}
                {paid(x) ? <span className="text-mute">Paid</span> : <button type="button" className={link + " text-mute"} onClick={() => undoExtra(project.id, x.id)}>{x.status === "agreed" || x.status === "declined" ? "Undo" : "Remove"}</button>}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {more ? <p className="text-[0.9375rem]">{inr(project.quote!.acceptedTotal!)} quote + {inr(more)} extras.</p> : null}
      {moved ? <p className="text-[0.9375rem]">Delivery is now <b>{day(moved)}</b>.</p> : null}
      {free ? <p className="rounded-btn bg-lavender p-3 text-[0.9375rem]"><b>Free extras given: {inr(free)}.</b> Only you see this total, unless you mention it.</p> : null}
      {open ? <ExtraSheet project={project} analysis={analysis} deal={deal} first={hints} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

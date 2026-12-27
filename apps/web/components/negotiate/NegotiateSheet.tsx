"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { aiDestination } from "@/components/project/AiBar";
import { Button, buttonClasses } from "@/components/ui/Button";
import { MonoLabel } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { readReply, writeReply, type AiProblem } from "@/lib/ai/negotiate";
import { useAiPrefs } from "@/lib/ai/prefs";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import {
  askedPrice, cutChoices, fillGaps, firstName, hideForReply, looksHinglish, lowestPrice, mailtoLink, parseContact, suggestCuts, suggestDiscount, whatsappLink,
  type Approach, type Channel, type CutPicks, type Gap, type MessageTone, type ReplyLanguage, type ReplyReading,
} from "@/lib/engine";
import { inr } from "@/lib/money";
import { cutNames, cutOffer, discountOffer, firstCalmDay, replySince } from "@/lib/negotiate";
import { readyReply } from "@/lib/negotiateMessage";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { logDraft, offerPrice, setQuote, undoOffer, type LockedQuote, type Project } from "@/lib/projects";
import { RoomField } from "./RoomField";

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[0.9375rem]";
const day = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

const PROBLEM: Record<AiProblem, string> = {
  off: "AI is off in Settings.",
  leak: "Nothing was sent, because a name or contact could still be seen after hiding.",
  user_cap: "You have used today's free AI help.",
  no_links: "No AI is set up yet.",
  unauthorized: "Please sign in again to use AI.",
  unavailable: "The AI is busy right now.",
  unusable: "The AI's reply had a price of its own in it, so it was thrown away.",
};

const APPROACHES: { id: Approach; title: string; body: string }[] = [
  { id: "cut", title: "Cut something", body: "Less work for less money." },
  { id: "discount", title: "Small discount", body: "Same work, slightly lower price." },
  { id: "hold", title: "Hold the price", body: "Explain what it covers." },
];

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-5 first:border-0 first:pt-0">
      <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

/** Helps answer "thoda kam karo na". AI reads and writes; the prices are worked out here, and you choose and send. Mount it only while it is open. */
export function NegotiateSheet({ project, locked, onClose }: { project: Project; locked: LockedQuote; onClose: () => void }) {
  const { toast } = useToast();
  const prefs = usePrefs();
  const ai = useAiPrefs();
  const [now] = useState(() => new Date());
  const total = locked.quote.total;

  const [said, setSaid] = useState(() => replySince(project));
  const [typedPrice, setTypedPrice] = useState<string | null>(null);
  const [reading, setReading] = useState<{ of: string; value: ReplyReading; by: string } | null>(null);
  const [busy, setBusy] = useState<"read" | "write" | null>(null);
  const [problem, setProblem] = useState<{ step: "read" | "write"; reason: AiProblem } | null>(null);
  const [chosen, setChosen] = useState<Approach | null>(null);
  const [ownPicks, setOwnPicks] = useState<CutPicks | null>(null);
  const [ownOffer, setOwnOffer] = useState<string | null>(null);
  const calm = firstCalmDay(locked.settings.rushThresholdDays, now);
  const [newDate, setNewDate] = useState(calm);
  const [ownLanguage, setLanguage] = useState<ReplyLanguage | null>(null);
  const [tweak, setTweak] = useState("");
  const [written, setWritten] = useState<{ key: string; text: string } | null>(null);
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);

  const people = useMemo(() => [project.clientName, prefs.myName, ...Object.keys(project.roles)], [project.clientName, prefs.myName, project.roles]);
  // a reading only counts for the message it was made from
  const read = reading?.of === said ? reading : null;
  const guess = askedPrice(said, total);
  const target = typedPrice === null ? guess : Number(typedPrice) > 0 ? Number(typedPrice) : undefined;

  // what each option comes to
  const choices = useMemo(() => cutChoices(locked), [locked]);
  const canDrop = read?.value.canDrop;
  const suggested = useMemo(() => suggestCuts(locked, target, canDrop), [locked, target, canDrop]);
  const picks = ownPicks ?? suggested ?? {};
  const cut = cutOffer(locked, picks, newDate);
  const room = project.quote?.room ?? prefs.room;
  const lowest = lowestPrice(locked, room);
  const opening = suggestDiscount(locked, room, target);
  const offerTotal = ownOffer === null ? opening : Math.round(Number(ownOffer)) || null;
  const discount = offerTotal !== null && offerTotal > 0 && offerTotal < total ? discountOffer(locked, offerTotal) : null;

  const can: Record<Approach, boolean> = { cut: choices.length > 0, discount: lowest === null || lowest < total, hold: true };
  const wish = chosen ?? read?.value.suggestion ?? "cut";
  // a discount that cannot reach their price only spends your room, so less work is the better opening
  const steered = !chosen && wish === "discount" && (opening === null || (target !== undefined && lowest !== null && target < lowest)) ? "cut" : wish;
  const approach: Approach = can[steered] ? steered : can.cut ? "cut" : "hold";
  const next = approach === "cut" ? (cut.quote.total < total && cut.quote.lines.length ? cut : null) : approach === "discount" ? discount : null;
  const ready = approach === "hold" || next !== null;

  // the reply, with gaps for everything the AI must not decide
  const extras = read?.value.extras ?? [];
  const language = ownLanguage ?? (looksHinglish(said) ? "hinglish" : "english");
  const removed = approach === "cut" ? cutNames(locked, picks, language) : [];
  const values: Partial<Record<Gap, string>> = {
    ...(firstName(project.clientName) ? { CLIENT: firstName(project.clientName) } : {}),
    OLD_PRICE: inr(total),
    ...(next ? { NEW_PRICE: inr(next.quote.total) } : {}),
    ...(approach === "cut" && picks.rush ? { NEW_DATE: day(newDate) } : {}),
    ...(prefs.channel === "email" && prefs.myName ? { MY_NAME: prefs.myName } : {}),
  };
  const gaps = Object.keys(values) as Gap[];
  const input = { approach, removed, extras: extras.map((x) => x.what), gaps, tone: prefs.tone, language, channel: prefs.channel };
  const key = JSON.stringify(input);
  const draft = written?.key === key ? written.text : readyReply(input);
  const base = fillGaps(draft, values);
  const text = edited?.base === base ? edited.text : base;
  const subject = `About the quote for ${project.name}`;

  const to = parseContact(project.contact);
  const wa = prefs.channel === "whatsapp" ? whatsappLink(to.phone, text) : null;
  const mail = prefs.channel === "email" ? mailtoLink(to.email, subject, text) : null;
  const sentText = hideForReply(said, people).text;

  async function understand() {
    setBusy("read");
    setProblem(null);
    const items = locked.quote.lines.map((l) => ({ id: l.id, label: l.id === "pages" ? "Pages" : l.label }));
    if (locked.quote.extras) items.push({ id: "extras", label: "Extra rounds of changes" });
    if (locked.quote.rush) items.push({ id: "rush", label: "Fast delivery" });
    const r = await readReply(said, people, items, ai);
    setBusy(null);
    if (!r.ok) return setProblem({ step: "read", reason: r.reason });
    setReading({ of: said, value: r.value, by: r.by });
    setChosen(null);
    setOwnPicks(null);
  }

  async function write(how?: string) {
    setBusy("write");
    setProblem(null);
    // put the gaps back into what is on screen, so changes made by hand survive; a number typed by hand cannot be sent
    let previous = text;
    for (const g of gaps) previous = previous.split(values[g]!).join(`[${g}]`);
    if (/\d/.test(previous)) previous = draft;
    const covers = locked.quote.lines.filter((l) => l.id !== "features.core").map((l) => (l.id === "pages" ? "Pages" : l.label));
    const r = await writeReply({ ...input, covers, message: said, ...(how ? { tweak: how, previous } : {}) }, people, ai);
    setBusy(null);
    if (!r.ok) return setProblem({ step: "write", reason: r.reason });
    setWritten({ key, text: r.value });
    setEdited(null);
    setTweak("");
  }

  const log = () => logDraft(project.id, { topic: "Payment", channel: prefs.channel, text });

  async function copy(): Promise<boolean> {
    const ok = await copyText(prefs.channel === "email" ? `Subject: ${subject}\n\n${text}` : text);
    if (ok) log();
    toast(ok ? "Reply copied" : "Could not copy. Select the text and copy it yourself.");
    return ok;
  }

  function useThisPrice() {
    if (!next) return;
    offerPrice(project.id, next);
    toast(`The quote is now ${inr(next.quote.total)}.`);
    onClose();
  }

  const help = (step: "read" | "write") =>
    problem?.step === step ? (
      <p role="status" className="rounded-btn border border-watermelon p-3 text-[0.9375rem]">
        {PROBLEM[problem.reason]} {step === "read" ? "You can still choose an option below yourself." : "The reply below still works."}{" "}
        {["off", "no_links", "user_cap"].includes(problem.reason) ? <Link href="/settings" className="font-semibold underline underline-offset-4">AI settings</Link> : null}
      </p>
    ) : null;

  return (
    <Dialog open onClose={onClose} title="Client wants it cheaper" wide>
      <div className="flex flex-col gap-6">
        <Step title="1. What did they say?">
          <textarea aria-label="The client's message" value={said} onChange={(e) => { setSaid(e.target.value); setProblem(null); }} rows={3} maxLength={6000}
            placeholder="Paste their reply, e.g. “thoda kam karo na”" className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-3 text-[1rem] leading-snug placeholder:text-mute/80" />
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-[0.9375rem]">
              Their price, if they gave one (₹)
              <input type="number" min={0} value={typedPrice ?? guess ?? ""} onChange={(e) => { setTypedPrice(e.target.value); setOwnPicks(null); setOwnOffer(null); }} className={field} />
            </label>
            {ai.mode === "off" ? null : <Button variant="dark" disabled={!said.trim() || busy !== null} onClick={understand}>{busy === "read" ? "Reading…" : "Read it with AI"}</Button>}
          </div>
          {said.trim() && ai.mode !== "off" ? (
            <details className="text-[0.875rem] text-mute">
              <summary className="cursor-pointer font-semibold">See what the AI gets</summary>
              <p className="mt-2 rounded-btn border border-line p-3 whitespace-pre-wrap text-ink">{sentText}</p>
              <p className="mt-2">Plus the names of the items in your quote, and any change you ask for. Your prices and your room to negotiate are never sent. It goes to {aiDestination(ai)}.</p>
            </details>
          ) : null}
          {help("read")}
          {read ? (
            <div role="status" className="flex flex-col gap-2 rounded-btn bg-lavender p-4 text-[0.9375rem]">
              <p>
                <b>{read.value.wantsLess ? "They want a lower price." : "This does not look like a push on the price."}</b>
                {read.value.priceQuote ? <> They wrote: &ldquo;{read.value.priceQuote}&rdquo;</> : null}
              </p>
              {read.value.why ? <p>{read.value.why}</p> : null}
              {extras.length ? (
                <div>
                  <b>They also asked for something new.</b> It is not in any price below, and the reply says so.
                  <ul className="mt-1 list-disc pl-5">{extras.map((x, i) => <li key={i}>{x.what}: &ldquo;{x.quote}&rdquo;</li>)}</ul>
                </div>
              ) : null}
              <p className="text-[0.875rem] text-mute">Read by {read.by}. If this is wrong, choose what fits below.</p>
            </div>
          ) : null}
        </Step>

        <Step title="2. What do you want to do?">
          <div role="radiogroup" aria-label="How to answer" className="grid gap-3 sm:grid-cols-3">
            {APPROACHES.map((a) => {
              const price = a.id === "hold" ? total : a.id === "cut" ? (cut.quote.lines.length ? cut.quote.total : null) : discount?.quote.total;
              return (
                <button key={a.id} type="button" role="radio" aria-checked={approach === a.id} disabled={!can[a.id]} onClick={() => setChosen(a.id)}
                  className={cn("flex flex-col items-start justify-start rounded-card border p-4 text-left disabled:opacity-50", approach === a.id ? "border-2 border-ink bg-white" : "border-ink/25 bg-white/50 hover:border-ink/50")}>
                  <span className="block font-semibold">{a.title}</span>
                  <span className="mt-1 block font-display text-[1.375rem] font-bold tracking-tight">{price ? inr(price) : "—"}</span>
                  <span className="mt-1 block text-[0.875rem] text-mute">{can[a.id] ? a.body : a.id === "discount" ? "You have no room left on this quote." : "Nothing here can be left out."}</span>
                  {read?.value.wantsLess && read.value.suggestion === a.id && steered === a.id ? <span className="mt-2 inline-block rounded-chip bg-lavender px-2 py-0.5 text-[0.875rem] font-semibold">AI suggests this</span> : null}
                </button>
              );
            })}
          </div>

          {approach === "cut" ? (
            <div className="flex flex-col gap-2">
              {suggested === null && target !== undefined && ownPicks === null ? <p className="text-[0.9375rem]">Leaving things out does not get down to {inr(target)}. Pick what could go and see how close you get.</p> : null}
              <ul className="flex flex-col divide-y divide-line">
                {choices.map((c) => (
                  <li key={c.id} className="flex min-h-12 flex-wrap items-center justify-between gap-3 py-2">
                    {c.max > 1 ? (
                      <label className="flex items-center gap-3">
                        <select value={picks[c.id] ?? 0} onChange={(e) => setOwnPicks({ ...picks, [c.id]: Number(e.target.value) })} className={field}>
                          {Array.from({ length: c.max + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                        {c.label}
                      </label>
                    ) : (
                      <label className="flex min-h-11 items-center gap-3">
                        <input type="checkbox" className="size-5" checked={!!picks[c.id]} onChange={(e) => setOwnPicks({ ...picks, [c.id]: e.target.checked ? 1 : 0 })} />
                        {c.label}
                      </label>
                    )}
                    <span className="text-[0.9375rem] text-mute">saves {inr(c.saves)}{c.max > 1 ? " each" : ""}</span>
                  </li>
                ))}
              </ul>
              {picks.rush ? (
                <label className="flex flex-col gap-1 self-start text-[0.9375rem]">
                  New delivery date
                  <input type="date" min={calm} value={newDate} onChange={(e) => setNewDate(e.target.value && e.target.value >= calm ? e.target.value : calm)} className={field} />
                </label>
              ) : null}
              {!next ? <p className="text-[0.9375rem]">Pick at least one thing to leave out, and keep at least one in.</p> : null}
            </div>
          ) : null}

          {approach === "discount" ? (
            <div className="flex flex-col gap-4">
              <RoomField room={room} onChange={(r) => { setQuote(project.id, { room: r }); setOwnOffer(null); }} hint="The most you would take off this quote. Only you see it. Set a usual one in Settings." />
              {lowest !== null ? (
                <label className="flex flex-col gap-1 self-start text-[0.9375rem]">
                  Price to offer (₹)
                  <input type="number" min={0} max={total} value={ownOffer ?? opening ?? ""} onChange={(e) => setOwnOffer(e.target.value)} className={field} />
                </label>
              ) : <p className="text-[0.9375rem]">Set this first, so the app never suggests more off than you are happy with.</p>}
              {lowest !== null && offerTotal !== null && offerTotal < lowest ? <p role="status" className="rounded-btn bg-lemon p-3 text-[0.9375rem]">This is below your lowest price, {inr(lowest)}.</p> : null}
              {lowest !== null && target !== undefined && target < lowest && (offerTotal ?? 0) >= lowest ? <p className="text-[0.9375rem]">Their {inr(target)} is below your lowest price, {inr(lowest)}. Cutting something may suit them better.</p> : null}
            </div>
          ) : null}
        </Step>

        {ready ? (
          <Step title="3. Your reply">
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value as ReplyLanguage)} className={field}>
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
              {ai.mode === "off" ? null : <Button variant="dark" disabled={busy !== null} onClick={() => write()}>{busy === "write" ? "Writing…" : "Write it with AI"}</Button>}
            </div>
            {help("write")}
            <MonoLabel>{text !== base ? "Your version" : written?.key === key ? "Written by AI, prices by the app" : "Ready-made reply"}</MonoLabel>
            <textarea aria-label="Your reply" value={text} onChange={(e) => setEdited({ base, text: e.target.value })} rows={Math.min(12, text.split("\n").length + 3)}
              className="w-full resize-y rounded-btn border border-ink/25 bg-white/70 p-4 text-[1rem] leading-relaxed" />
            {ai.mode === "off" ? null : (
              <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (tweak.trim() && !busy) void write(tweak.trim()); }}>
                {["Softer", "Shorter", "Firmer"].map((t) => <Button key={t} variant="outline" size="sm" disabled={busy !== null} onClick={() => write(t.toLowerCase())}>{t}</Button>)}
                <input aria-label="Tell the AI what to change" placeholder="Or say what to change" maxLength={200} value={tweak} onChange={(e) => setTweak(e.target.value)} className={field + " min-w-0 flex-1"} />
                <Button type="submit" variant="outline" size="sm" disabled={!tweak.trim() || busy !== null}>Change it</Button>
              </form>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="dark" onClick={() => void copy()}><CopyIcon width={16} height={16} />Copy reply</Button>
              {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" onClick={log} className={buttonClasses("outline")}>Open in WhatsApp</a> : null}
              {mail ? <a href={mail.href} onClick={log} className={buttonClasses("outline")}>Open in email</a> : null}
            </div>
            <p className="text-[0.875rem] text-mute">Nothing is sent for you.</p>
          </Step>
        ) : null}

        {next ? (
          <Step title="4. Update the quote">
            <p className="text-[0.9375rem]">Once you have sent the reply, save {inr(next.quote.total)} as the price the client has. The earlier {inr(total)} is kept.</p>
            <Button variant="primary" className="self-start" onClick={useThisPrice}>Use this price</Button>
          </Step>
        ) : null}
      </div>
    </Dialog>
  );
}

/** Shown under a sent quote: the way in, a nudge when their last message is about the price, and the prices they had before. */
export function NegotiateStrip({ project, locked, nudge }: { project: Project; locked: LockedQuote; nudge: boolean }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const offers = project.quote?.offers ?? [];
  const last = offers.at(-1);
  return (
    <div className="flex flex-col gap-3">
      {nudge ? <p role="status" className="rounded-btn bg-lemon p-3 text-[0.9375rem]"><b>Their last message may be about the price.</b> See your options before you answer.</p> : null}
      {locked.cut?.length ? <p className="text-[0.9375rem]"><b>Left out to lower the price:</b> {locked.cut.map((c) => c.label).join(", ")}{locked.deliverBy ? `. Delivery moves to ${day(locked.deliverBy)}` : ""}.</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={nudge ? "primary" : "outline"} onClick={() => setOpen(true)}>Client wants it cheaper</Button>
        {last ? (
          <span className="flex flex-wrap items-center gap-2 text-[0.9375rem] text-mute">
            Before: {offers.map((o) => inr(o.locked.quote.total)).join(", then ")}
            <button type="button" className="min-h-9 font-semibold text-ink underline underline-offset-4" onClick={() => { undoOffer(project.id); toast(`Back to ${inr(last.locked.quote.total)}.`); }}>Go back to {inr(last.locked.quote.total)}</button>
          </span>
        ) : null}
      </div>
      {open ? <NegotiateSheet project={project} locked={locked} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

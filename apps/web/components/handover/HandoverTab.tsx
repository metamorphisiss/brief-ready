"use client";

import { useMemo, useState } from "react";
import { MessageSheet } from "@/components/project/MessageSheet";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Section } from "@/components/ui/Section";
import { useToast } from "@/components/ui/Toast";
import { isoDay } from "@/lib/agenda";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import type { Analysis } from "@/lib/engine";
import { closeHandover, createHandover, failureText, updateHandover } from "@/lib/handover/client";
import { handoverMessage } from "@/lib/handover/message";
import { buildPack, handoverOf, PACK_LIMITS, PACK_PARTS, packGaps, packKey, safeLink, type Pack } from "@/lib/handover/pack";
import { isUpiId } from "@/lib/paymentReminder";
import { usePrefs } from "@/lib/prefs";
import { newId, readProjects, setHandover, type Project } from "@/lib/projects";
import { PackView } from "./PackView";

const field = "min-h-11 w-full rounded-btn border border-ink/25 bg-card px-3 text-[1rem] text-ink";
const small = "flex flex-col gap-1 text-[0.875rem] text-mute";
const remove = "min-h-9 px-2 text-[0.875rem] font-semibold text-mute underline underline-offset-4 hover:text-ink";
const longDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** The client's page as the project stands now, and whether the one they have is behind it. */
export function usePack(project: Project, analysis: Analysis): { pack: Pack; behind: boolean } {
  const { myName } = usePrefs();
  const pack = useMemo(() => buildPack(project, analysis, { today: isoDay(new Date()), myName }), [project, analysis, myName]);
  const link = project.handover?.link;
  return { pack, behind: Boolean(link && link.shown !== packKey(pack)) };
}

/** Shown on every tab once the project is delivered, until the client has a page that is up to date. */
export function HandoverBanner({ project, analysis, onOpen }: { project: Project; analysis: Analysis; onOpen: () => void }) {
  const { behind } = usePack(project, analysis);
  const link = project.handover?.link;
  if (link ? !behind : project.stage !== "delivered" && project.stage !== "paid") return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-lavender p-5">
      <div>
        <p className="font-display text-[1.375rem] leading-tight font-bold tracking-tight">{link ? "The client's page is out of date" : "Project done?"}</p>
        <p className="mt-1 text-[1rem]">{link ? "Something changed since you shared the handover pack." : "Give the client one page with what was agreed, the files, hosting and what is left to pay."}</p>
      </div>
      <Button variant="dark" className="!text-land-cream" onClick={onOpen}>{link ? "Check and update" : "Create handover pack"}</Button>
    </div>
  );
}

function LinkCard({ project, pack, behind, gaps }: { project: Project; pack: Pack; behind: boolean; gaps: string[] }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sheet, setSheet] = useState<"message" | "off" | null>(null);
  const [now] = useState(() => Date.now());
  const link = project.handover?.link;
  const url = link && typeof window !== "undefined" ? `${window.location.origin}/h/${link.token}` : "";
  const expired = Boolean(link && Date.parse(link.expiresAt) < now);

  async function create() {
    setBusy(true);
    setErr("");
    const r = await createHandover(pack);
    setBusy(false);
    if (!r.ok || !r.token || !r.ownerKey || !r.expiresAt) return setErr(failureText(r.reason));
    const made = { token: r.token, ownerKey: r.ownerKey };
    // deleted while we waited: nobody could ever turn that page off, so do it now
    if (!readProjects().some((p) => p.id === project.id)) return void closeHandover(made);
    setHandover(project.id, { fromName: pack.fromName, link: { ...made, expiresAt: r.expiresAt, updatedAt: new Date().toISOString(), shown: packKey(pack) } });
    toast("Handover pack created");
  }

  async function update(renew: boolean) {
    if (!link) return;
    setBusy(true);
    setErr("");
    const r = await updateHandover(link, pack, renew);
    setBusy(false);
    if (r.reason === "missing" || r.reason === "revoked") {
      setHandover(project.id, { link: undefined });
      return setErr("That page no longer exists. Create a new one and send the client the new link.");
    }
    if (!r.ok || !r.expiresAt) return setErr(failureText(r.reason));
    setHandover(project.id, { link: { ...link, expiresAt: r.expiresAt, updatedAt: new Date().toISOString(), shown: packKey(pack) } });
    toast(renew ? "Renewed for 12 months. The link is the same." : "The client's page is up to date");
  }

  async function turnOff() {
    if (!link) return;
    setBusy(true);
    const off = await closeHandover(link);
    setBusy(false);
    setSheet(null);
    if (!off) return toast("Could not turn the page off, so it may still open. Try again.");
    setHandover(project.id, { link: undefined });
    toast("Page turned off");
  }

  return (
    <Card tone="lavender" className="flex flex-col gap-4">
      <MonoLabel tone="lavender">Handover pack</MonoLabel>
      {link ? (
        <>
          <p className="text-[1rem]">
            {expired ? "This page has expired, so the client cannot open it. Renew it and the same link works again." : "The client opens this link without an account. Anyone who has the link can see the page."}
          </p>
          <div className="rounded-btn border border-ink/20 bg-white/70 p-3 font-mono text-[0.875rem] break-all">{url}</div>
          <p className="text-[0.875rem] text-mute">
            {expired ? "Expired" : "Open until"} {longDay(link.expiresAt)} · updated {longDay(link.updatedAt)}{link.sentAt ? ` · sent ${longDay(link.sentAt)}` : ""}
          </p>
          {behind && !expired ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-btn bg-lemon p-3">
              <p className="text-[0.9375rem] font-semibold">The client still sees the older version.</p>
              <Button variant="dark" size="sm" disabled={busy} onClick={() => void update(false)}>Update their page</Button>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-3">
            {expired ? (
              <Button variant="primary" disabled={busy} onClick={() => void update(true)}>Renew for 12 months</Button>
            ) : (
              <>
                <Button variant="primary" onClick={() => setSheet("message")}>Send to client</Button>
                <Button variant="dark" onClick={() => void copyText(url).then((ok) => toast(ok ? "Link copied" : "Could not copy."))}>Copy link</Button>
                <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClasses("outline")}>Open page</a>
                <Button variant="outline" disabled={busy} onClick={() => void update(true)}>Renew for 12 months</Button>
              </>
            )}
            <Button variant="outline" disabled={busy} onClick={() => setSheet("off")}>Turn off</Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-[1rem]">Check the preview, then create the link. The client sees exactly what the preview shows, for 12 months. You can renew it or turn it off any time.</p>
          <Button variant="primary" className="self-start" disabled={busy} onClick={() => void create()}>{busy ? "Creating…" : "Create the link"}</Button>
        </>
      )}
      {err ? <p role="alert" className="text-[0.9375rem] font-semibold text-watermelon-text">{err}</p> : null}
      {gaps.length ? (
        <div className="border-t border-line pt-4">
          <h3 className="text-[1rem] font-bold">{link ? "Worth checking" : "Worth checking first"}</h3>
          <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-[0.9375rem]">{gaps.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      ) : null}

      {sheet === "message" && link ? (
        <MessageSheet
          title="Send the handover pack"
          clientName={project.clientName}
          subjectName={project.name}
          contact={project.contact}
          write={(base) => handoverMessage({ ...base, url, left: pack.payments?.left ?? 0 })}
          onSent={() => {
            setHandover(project.id, { link: { ...link, sentAt: new Date().toISOString() } });
            toast("Marked as sent");
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      <Dialog open={sheet === "off"} onClose={() => { if (!busy) setSheet(null); }} title="Turn off this page?">
        <p className="text-[0.9375rem] text-mute">The client&apos;s link stops working and the page is emptied. This link cannot be turned back on, but you can create a new one.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="outline" disabled={busy} onClick={() => setSheet(null)}>Keep it</Button>
          <Button variant="dark" disabled={busy} onClick={() => void turnOff()}>{busy ? "Turning off…" : "Yes, turn it off"}</Button>
        </div>
      </Dialog>
    </Card>
  );
}

function FilesSection({ project }: { project: Project }) {
  const { files } = handoverOf(project);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const full = files.length >= PACK_LIMITS.files;
  return (
    <Section title="Files" summary={files.length ? `${files.length} ${files.length === 1 ? "link" : "links"}` : "Add links"} defaultOpen>
      <p className="text-[0.9375rem]">Link to where the files are, such as Drive, Dropbox, Figma or GitHub. Check that the client can open each one.</p>
      {files.length ? (
        <ul className="mt-3">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-b-0">
              <span className="min-w-0"><b className="block truncate text-[1rem]">{f.name}</b><span className="block truncate text-[0.875rem] text-mute">{f.url}</span></span>
              <button type="button" aria-label={`Remove ${f.name}`} className={remove} onClick={() => setHandover(project.id, { files: files.filter((x) => x.id !== f.id) })}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="mt-3 grid items-end gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const safe = safeLink(url);
          if (!name.trim()) return setErr("Give the file a name the client will recognise.");
          if (!safe) return setErr("Use a full https link, without a login in it.");
          setHandover(project.id, { files: [...files, { id: newId(), name: name.trim(), url: safe }] });
          setName("");
          setUrl("");
          setErr("");
        }}
      >
        <label className={small}>Name<input value={name} maxLength={PACK_LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder="Logo and brand files" className={field} /></label>
        <label className={small}>Link<input value={url} inputMode="url" autoCapitalize="none" spellCheck={false} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" className={field} /></label>
        {err ? <p role="alert" className="text-[0.875rem] font-semibold text-watermelon-text sm:col-span-2">{err}</p> : null}
        <Button type="submit" variant="dark" size="sm" className="justify-self-start" disabled={full}>{full ? "That is the most a page can hold" : "Add file link"}</Button>
      </form>
    </Section>
  );
}

function LoginsSection({ project, onOpenHosting }: { project: Project; onOpenHosting: () => void }) {
  const { logins } = handoverOf(project);
  const [what, setWhat] = useState("");
  const [how, setHow] = useState("");
  const [on, setOn] = useState("");
  return (
    <Section title="Logins and hosting" summary={logins.length ? `${logins.length} handed over` : "Where they are"} defaultOpen>
      <p className="text-[0.9375rem]">
        Never type a password here. Note where you handed each login over, so the client knows where to look. Hosting notes and renewal dates come from{" "}
        <button type="button" onClick={onOpenHosting} className="font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink">Hosting and domain</button>.
      </p>
      {logins.length ? (
        <ul className="mt-3">
          {logins.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 border-b border-line py-2 text-[1rem] last:border-b-0">
              <span className="min-w-0 break-words"><b>{l.what}:</b> {l.how}{l.on ? `, ${longDay(`${l.on}T00:00:00`)}` : ""}</span>
              <button type="button" aria-label={`Remove ${l.what}`} className={remove} onClick={() => setHandover(project.id, { logins: logins.filter((x) => x.id !== l.id) })}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="mt-3 grid items-end gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!what.trim() || !how.trim() || logins.length >= PACK_LIMITS.rows) return;
          setHandover(project.id, { logins: [...logins, { id: newId(), what: what.trim(), how: how.trim(), on: on || undefined }] });
          setWhat("");
          setHow("");
          setOn("");
        }}
      >
        <label className={small}>Login<input required value={what} maxLength={PACK_LIMITS.name} onChange={(e) => setWhat(e.target.value)} placeholder="Hosting account" className={field} /></label>
        <label className={small}>Where it was handed over<input required value={how} maxLength={PACK_LIMITS.name} onChange={(e) => setHow(e.target.value)} placeholder="Sent by WhatsApp" className={field} /></label>
        <label className={small}>Date (optional)<input type="date" value={on} onChange={(e) => setOn(e.target.value)} className={field} /></label>
        <Button type="submit" variant="dark" size="sm" className="justify-self-start">Add login note</Button>
      </form>
    </Section>
  );
}

function PageSection({ project, pack }: { project: Project; pack: Pack }) {
  const prefs = usePrefs();
  const h = handoverOf(project);
  const canPay = isUpiId(prefs.upiId) || Boolean(h.upiId);
  const check = "flex min-h-11 cursor-pointer items-center gap-3 rounded-btn px-2 text-[1rem] hover:bg-white/50";
  return (
    <Section title="What to show" summary={h.hidden.length ? `${h.hidden.length} left out` : "Everything"} defaultOpen>
      <fieldset>
        <legend className="sr-only">Parts of the page</legend>
        <div className="grid sm:grid-cols-2">
          {PACK_PARTS.map((p) => (
            <label key={p.id} className={check}>
              <input
                type="checkbox"
                className="size-5 accent-[var(--dot-ok)]"
                checked={!h.hidden.includes(p.id)}
                onChange={(e) => setHandover(project.id, { hidden: e.target.checked ? h.hidden.filter((x) => x !== p.id) : [...h.hidden, p.id] })}
              />
              {p.title}
            </label>
          ))}
        </div>
        {canPay ? (
          <label className={cn(check, "mt-1 border-t border-line pt-1")}>
            <input
              type="checkbox"
              className="size-5 accent-[var(--dot-ok)]"
              checked={Boolean(h.upiId)}
              onChange={(e) => setHandover(project.id, { upiId: e.target.checked ? prefs.upiId.trim() : undefined })}
            />
            <span>Show my UPI ID ({h.upiId || prefs.upiId.trim()}) while money is due</span>
          </label>
        ) : pack.payments?.left ? (
          <p className="mt-2 px-2 text-[0.875rem] text-mute">To show a UPI ID here, add yours in Settings first.</p>
        ) : null}
      </fieldset>
      <div className="mt-3 flex flex-col gap-3">
        <label className={small}>Your name on the page<input value={h.fromName ?? prefs.myName} maxLength={PACK_LIMITS.name} onChange={(e) => setHandover(project.id, { fromName: e.target.value })} className={field} /></label>
        <label className={small}>A note to the client (optional)<textarea value={h.note} maxLength={PACK_LIMITS.note} rows={3} onChange={(e) => setHandover(project.id, { note: e.target.value })} placeholder="Thanks for a great project! Message me if anything breaks." className={cn(field, "py-2.5")} /></label>
      </div>
    </Section>
  );
}

/** Project done: one page for the client with what was agreed, the files, hosting and what is left to pay. */
export function HandoverTab({ project, analysis, onOpenHosting }: { project: Project; analysis: Analysis; onOpenHosting: () => void }) {
  const { pack, behind } = usePack(project, analysis);
  const gaps = useMemo(() => packGaps(pack, analysis), [pack, analysis]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <LinkCard project={project} pack={pack} behind={behind} gaps={gaps} />
        <FilesSection project={project} />
        <LoginsSection project={project} onOpenHosting={onOpenHosting} />
        <PageSection project={project} pack={pack} />
      </div>
      <section aria-label="Preview of the client's page" className="rounded-panel border border-line p-4 md:p-6">
        <p className="mono-label mb-5 border-b border-line pb-3">Preview · what the client sees</p>
        <PackView pack={pack} preview />
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Chip, type ChipStatus } from "@/components/ui/Chip";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { cn } from "@/lib/cn";
import type { Analysis } from "@/lib/engine";
import { addReminder, setHostingItem, type HostingStatus, type Project } from "@/lib/projects";

interface Row {
  id: string;
  title: string;
  hint: string;
  /** The decision-tree point that already answers it, if the client said something. */
  node?: string;
  ask: string;
}

export const HOSTING_ROWS: Row[] = [
  { id: "domain", title: "Domain", hint: "Who buys it, which registrar, is the name chosen and is it available?", node: "hosting.domain", ask: "Do you already own a domain name, or should we buy one? If you own it, which registrar is it with?" },
  { id: "dns", title: "DNS access", hint: "Who can change the domain's settings?", ask: "Who has access to the domain's DNS settings? If it is someone else, can you ask them to add me?" },
  { id: "hosting", title: "Hosting and deployment", hint: "Their existing host, one you set up, or a platform. How the site gets published, and SSL.", node: "hosting.hosting", ask: "Do you already have hosting, or should I set it up for you? Where should the site be published?" },
  { id: "email", title: "Email on the domain", hint: "Addresses like hello@theirbusiness.com: how many, and who sets them up?", ask: "Do you want email addresses on your own domain, like hello@yourbusiness.com? How many?" },
  { id: "ownership", title: "Handover and renewal", hint: "Who owns the accounts afterwards, and when do the domain and hosting renew?", ask: "After launch, who should own the domain and hosting accounts, and when do they renew?" },
];

const STATUS: Record<HostingStatus, { chip: ChipStatus; label: string }> = {
  missing: { chip: "missing", label: "Missing" },
  asked: { chip: "unclear", label: "Asked" },
  settled: { chip: "confirmed", label: "Settled" },
};

const field = "min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem]";

/** The status that counts: what you set, or what the client already confirmed in their words. */
export function hostingStatus(p: Project, a: Analysis, row: Row): HostingStatus {
  const own = p.hosting?.[row.id]?.status;
  if (own) return own;
  return row.node && a.evaluation.byId[row.node]?.state === "confirmed" ? "settled" : "missing";
}

export function hostingSettled(p: Project, a: Analysis) {
  return HOSTING_ROWS.filter((r) => hostingStatus(p, a, r) === "settled").length;
}

export function HostingTab({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const [renewal, setRenewal] = useState("");
  const settled = hostingSettled(project, analysis);
  const open = HOSTING_ROWS.filter((r) => hostingStatus(project, analysis, r) !== "settled");

  async function copyQuestions() {
    const first = (project.clientName || "there").trim().split(/\s+/)[0];
    const text = `Hi ${first}! A few quick ones on hosting and the domain:\n\n${open.map((r, i) => `${i + 1}. ${r.ask}`).join("\n")}`;
    const ok = await copyText(text);
    toast(ok ? "Copied" : "Could not copy.");
    if (ok) for (const r of open) if (hostingStatus(project, analysis, r) === "missing") setHostingItem(project.id, r.id, { status: "asked", note: project.hosting?.[r.id]?.note ?? "" });
  }

  return (
    <div className="flex flex-col gap-5">
      <Card tone="lemon" className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <MonoLabel tone="lemon">Hosting and domain</MonoLabel>
          <p className="mt-2 font-display text-[1.75rem] font-bold tracking-tight">{settled} of {HOSTING_ROWS.length} settled</p>
          <p className="mt-1 max-w-2xl text-[0.9375rem]">
            Never type a password or a registrar login here. Ask the client to hand credentials over through their own channel, and keep them in your password manager.
          </p>
        </div>
        {open.length ? <Button variant="dark" onClick={copyQuestions}>Copy the {open.length} open {open.length === 1 ? "question" : "questions"}</Button> : null}
      </Card>

      <ul className="grid gap-4 lg:grid-cols-2">
        {HOSTING_ROWS.map((r) => {
          const st = hostingStatus(project, analysis, r);
          const item = project.hosting?.[r.id];
          const fromClient = !item?.status && st === "settled";
          return (
            <li key={r.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-[1.375rem] font-bold tracking-tight">{r.title}</h3>
                  <Chip status={STATUS[st].chip} label={fromClient ? "Settled by the client" : STATUS[st].label} />
                </div>
                <p className="text-[0.9375rem] text-mute">{r.hint}</p>
                <div className="grid gap-3 sm:grid-cols-[9.375rem_1fr]">
                  <label className="flex flex-col gap-1 text-[0.875rem] text-mute">
                    Status
                    <select value={st} onChange={(e) => setHostingItem(project.id, r.id, { status: e.target.value as HostingStatus, note: item?.note ?? "" })} className={cn(field, "text-ink")}>
                      <option value="missing">Missing</option>
                      <option value="asked">Asked</option>
                      <option value="settled">Settled</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[0.875rem] text-mute">
                    What was agreed
                    <input value={item?.note ?? ""} onChange={(e) => setHostingItem(project.id, r.id, { status: st, note: e.target.value })} placeholder="e.g. Client owns it, registered with GoDaddy" className={cn(field, "text-ink")} />
                  </label>
                </div>
                {r.id === "ownership" ? (
                  <form
                    className="mt-auto flex flex-wrap items-end gap-3 border-t border-line pt-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!renewal) return;
                      addReminder(project.id, { date: renewal, text: "Domain renewal", kind: "renewal" });
                      setRenewal("");
                      toast("Renewal added to the calendar.");
                    }}
                  >
                    <label className="flex flex-col gap-1 text-[0.875rem] text-mute">Renewal date<input type="date" value={renewal} onChange={(e) => setRenewal(e.target.value)} className={cn(field, "text-ink")} /></label>
                    <Button type="submit" variant="outline" size="sm">Add to the calendar</Button>
                  </form>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

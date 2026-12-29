"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DemoTag } from "@/components/ui/Chip";
import { Dialog } from "@/components/ui/Dialog";
import { ChevronRightIcon, FolderIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { Segments } from "@/components/home/FolderCard";
import type { Readiness } from "@/lib/engine";
import { TYPE_LABEL } from "@/lib/labels";
import { deleteProjectWithShare, setProjectType, setStage, type Project, type Stage } from "@/lib/projects";
import { cn } from "@/lib/cn";

const STAGES: { id: Stage; label: string; on: string }[] = [
  { id: "quote", label: "Quote", on: "bg-cantaloupe" },
  { id: "active", label: "Active", on: "bg-lavender" },
  { id: "delivered", label: "Delivered", on: "bg-lavender" },
  { id: "paid", label: "Paid", on: "bg-ink text-on-dark" },
];

/** The card under the tabs: folder, name, client, stage bar and "n of 8 settled". */
export function ProjectHeader({ project, readiness, aiChecked }: { project: Project; readiness: Readiness; /** An AI answer is part of what is shown. */ aiChecked: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const at = STAGES.findIndex((s) => s.id === project.stage);
  const hasLiveLink = Boolean((project.share && !project.share.revoked && project.share.inactiveReason !== "missing") || project.handover?.link);

  async function remove(force = false) {
    setBusy(true);
    const res = await deleteProjectWithShare(project.id, { force });
    setBusy(false);
    if (!res.deleted) {
      setLinkFailed(true);
      return;
    }
    setConfirmOpen(false);
    setLinkFailed(false);
    toast(hasLiveLink && !force ? "Project deleted and client link turned off." : "Project deleted.");
    router.push("/home");
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 panel-cream rounded-card border border-line p-5 md:px-7">
      <div className="flex min-w-0 items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-btn bg-lavender text-ink">
          <FolderIcon width={30} height={30} />
        </span>
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mono-label">
            <Link href="/home" className="hover:underline">Home</Link>
          </nav>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 break-words font-display sm:truncate text-[1.75rem] leading-tight font-bold tracking-tight md:text-[2rem]">{project.name}</h1>
            {project.sampleDay ? <DemoTag /> : null}
          </div>
          {project.sampleDay ? <p className="text-[0.9375rem] text-mute">Sample project, made-up client. Changes reset daily.</p> : null}
          <p className="flex flex-wrap items-center gap-x-2 text-[1rem] text-mute">
            <span>{project.clientName || "No client name"}{project.contact ? ` · ${project.contact}` : ""}</span>
            <span aria-hidden>·</span>
            <label>
              <span className="sr-only">Project type</span>
              <select
                value={project.projectType}
                onChange={(e) => setProjectType(project.id, e.target.value as Project["projectType"])}
                className="min-h-9 rounded-chip border border-ink/20 bg-card px-2 text-[0.9375rem] font-semibold text-ink"
              >
                <option value="informational">{TYPE_LABEL.informational}</option>
                <option value="ecommerce">{TYPE_LABEL.ecommerce}</option>
              </select>
            </label>
          </p>
        </div>
      </div>

      <ol aria-label="Project stage" className="flex flex-wrap items-center gap-1">
        {STAGES.map((s, i) => {
          const current = s.id === project.stage;
          return (
            <li key={s.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                onClick={() => setStage(project.id, s.id)}
                className={cn(
                  "min-h-10 rounded-chip px-3.5 text-[0.9375rem] font-semibold transition-colors",
                  current ? cn(s.on, "border border-ink/20 text-ink", s.id === "paid" && "text-on-dark") : i < at ? "bg-ink/10 text-ink" : "border border-dashed border-ink/35 text-mute hover:border-ink hover:text-ink",
                )}
              >
                {s.label}
              </button>
              {i < STAGES.length - 1 ? <ChevronRightIcon width={16} height={16} className="text-mute" /> : null}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col items-start gap-2 md:items-end">
        <p className="text-[1.0625rem] font-semibold">{readiness.settled} of {readiness.total} settled</p>
        <Segments settled={readiness.settled} total={readiness.total} />
        <p className="mono-label">{aiChecked ? "Checked with AI" : "Read without AI"}</p>
        <button
          type="button"
          onClick={() => { setLinkFailed(false); setConfirmOpen(true); }}
          className="text-[0.875rem] font-medium text-mute underline decoration-ink/25 underline-offset-4 hover:text-watermelon-text hover:decoration-watermelon-text"
        >
          Delete project
        </button>
      </div>

      <Dialog open={confirmOpen} onClose={() => { if (!busy) setConfirmOpen(false); }} title="Delete this project?">
        <p className="text-[0.9375rem] text-mute">
          This removes <b className="text-ink">{project.name}</b>, its messages, quote and payment plan.
          {hasLiveLink ? " Its client link will be turned off and cleared first." : ""} It cannot be undone.
        </p>
        {linkFailed ? (
          <p role="alert" className="mt-4 rounded-btn bg-lemon px-4 py-3 text-[0.9375rem] font-medium text-ink">
            Could not turn off every client link, so the project is still here. Any link that did close stays off, with its answers saved. Try again when you are online, or delete anyway (a link that is still on will stay open until it expires).
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="outline" disabled={busy} onClick={() => setConfirmOpen(false)}>Keep it</Button>
          {linkFailed ? (
            <Button variant="outline" disabled={busy} onClick={() => void remove(true)}>Delete anyway</Button>
          ) : null}
          <Button variant="dark" disabled={busy} onClick={() => void remove(false)}>
            {busy ? "Deleting…" : linkFailed ? "Try again" : "Yes, delete project"}
          </Button>
        </div>
      </Dialog>
    </header>
  );
}

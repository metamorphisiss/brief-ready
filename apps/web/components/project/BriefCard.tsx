"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { briefToMarkdown, briefToText, builderPrompt, buildBrief, checklistText, TBC, type Analysis, type BriefSection } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { setOverride, type Project } from "@/lib/projects";
import { TYPE_LABEL } from "@/lib/labels";

function sectionAsText(s: BriefSection): string {
  return s.lines.map((l) => `${l.label}: ${l.text}`).join("\n");
}

export function BriefCard({ project, analysis }: { project: Project; analysis: Analysis }) {
  const { toast } = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const brief = buildBrief(
    analysis,
    { projectName: project.name, clientName: project.clientName, projectTypeLabel: TYPE_LABEL[project.projectType] },
    project.overrides,
  );

  async function copy(kind: string, text: string) {
    const ok = await copyText(text);
    toast(ok ? "Copied" : "Could not copy. Select the text and copy it yourself.");
    if (ok) {
      setCopied(kind);
      setTimeout(() => setCopied((c) => (c === kind ? null : c)), 1600);
    }
  }

  const copyBtn = (kind: string, label: string, text: string) => (
    <Button variant="outline" size="sm" onClick={() => copy(kind, text)}>
      <CopyIcon width={16} height={16} />
      {copied === kind ? "Copied" : label}
    </Button>
  );

  return (
    <Section title="Brief" summary="Read, edit, copy">
      <div className="mb-4">
        <div className="flex flex-wrap gap-2">
          {copyBtn("text", "Copy brief", briefToText(brief))}
          {copyBtn("md", "Copy Markdown", briefToMarkdown(brief))}
          {copyBtn("check", "Copy checklist", checklistText(analysis))}
          {copyBtn("builder", "Copy builder prompt", builderPrompt(brief, { readiness: analysis.evaluation.readiness }))}
        </div>
      </div>

        <div className="flex flex-col gap-5">
          {brief.sections.map((s) => (
            <section key={s.id} aria-labelledby={`brief-${s.id}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 id={`brief-${s.id}`} className="font-display text-xl font-bold tracking-tight">{s.title}</h3>
                {editing === s.id ? null : (
                  <button
                    type="button"
                    className="min-h-9 rounded-btn px-2 text-[0.875rem] font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
                    onClick={() => { setDraft(s.override ?? sectionAsText(s)); setEditing(s.id); }}
                  >
                    Edit
                  </button>
                )}
              </div>
              {editing === s.id ? (
                <div className="mt-2 flex flex-col gap-2">
                  <label className="sr-only" htmlFor={`edit-${s.id}`}>Edit {s.title}</label>
                  <textarea
                    id={`edit-${s.id}`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={Math.min(10, Math.max(3, draft.split("\n").length + 1))}
                    className="w-full rounded-btn border border-ink/30 bg-white/70 p-3 text-[1rem] leading-snug"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button variant="dark" size="sm" onClick={() => { setOverride(project.id, s.id, draft.trim()); setEditing(null); }}>Save</Button>
                    <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
                    {s.override !== undefined ? (
                      <Button variant="ghost" size="sm" onClick={() => { setOverride(project.id, s.id, null); setEditing(null); }}>Reset to generated</Button>
                    ) : null}
                  </div>
                </div>
              ) : s.override !== undefined ? (
                <p className="mt-1 whitespace-pre-wrap text-[1rem]">
                  {s.override}
                  <span className="mono-label ml-2">edited by you</span>
                </p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1">
                  {s.lines.map((l, i) => (
                    <li key={`${l.label}-${i}`} className="text-[1rem] leading-snug">
                      <span className="font-semibold">{l.label}: </span>
                      {l.tbc ? <mark className="rounded-sm bg-lemon px-1.5 text-ink">{TBC}</mark> : <span>{l.text}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
    </Section>
  );
}

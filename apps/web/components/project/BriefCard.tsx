"use client";

import { Fragment, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { CopyIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { briefToMarkdown, briefToText, builderPrompt, buildBrief, checklistText, opensGroup, TBC, type Analysis, type BriefLine, type BriefSection } from "@/lib/engine";
import { copyText } from "@/lib/clipboard";
import { setOverride, type Project } from "@/lib/projects";
import { TYPE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";

function sectionAsText(s: BriefSection): string {
  return s.lines.map((l) => `${l.label}: ${l.text}`).join("\n");
}

/** The words as the brief shows them: the client's own words go in quote marks. */
function said(l: BriefLine) {
  return l.quote && l.text === l.quote ? `“${l.text}”` : l.text;
}

/** Project, client, type and readiness side by side. */
function Facts({ lines }: { lines: BriefLine[] }) {
  return (
    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 @lg:grid-cols-4">
      {lines.map((l) => (
        <div key={l.label}>
          <dt className="text-[0.8125rem] font-semibold text-mute">{l.label}</dt>
          <dd className="text-[1rem] leading-snug font-bold">{l.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Settled points as label and value; everything still open is gathered into one row of tags. */
function Rows({ section }: { section: BriefSection }) {
  const settled = section.lines.filter((l) => !l.tbc);
  const open = section.lines.filter((l) => l.tbc);
  const row = "grid gap-x-4 gap-y-1 @lg:grid-cols-[11rem_minmax(0,1fr)]";
  const term = "text-[0.9375rem] leading-snug font-semibold text-mute";
  return (
    <dl className="mt-1.5 flex flex-col gap-2.5">
      {settled.map((l, i) => (
        <div key={`${l.label}-${i}`} className={row}>
          <dt className={term}>{l.label}</dt>
          <dd className="text-[1rem] leading-snug">
            {l.items ? (
              <ul className="flex list-disc flex-col gap-1 pl-4">
                {l.items.map((words) => <li key={words}>“{words}”</li>)}
              </ul>
            ) : said(l)}
          </dd>
        </div>
      ))}
      {open.length ? (
        <div className={row}>
          <dt className={term}>
            <mark className="rounded-sm bg-lemon px-1.5 text-ink">{TBC}</mark>
          </dt>
          {/* a section with nothing but its own name open needs no tag repeating it */}
          <dd>
            {open.length === 1 && open[0].label === section.title ? null : (
              <ul className="flex flex-wrap gap-1.5">
                {open.map((l) => <li key={l.label} className="rounded-full border border-ink/20 px-2.5 py-0.5 text-[0.875rem] leading-snug font-semibold">{l.label}</li>)}
              </ul>
            )}
          </dd>
        </div>
      ) : null}
    </dl>
  );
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

      <div className="@container flex flex-col">
        {brief.sections.map((s, i) => {
          const Title = s.group ? "h4" : "h3";
          const newGroup = opensGroup(brief, i);
          return (
            <Fragment key={s.id}>
              {newGroup ? <h3 className="mt-4 border-t border-line pt-4 font-display text-xl font-bold tracking-tight">{s.group}</h3> : null}
              <section aria-labelledby={`brief-${s.id}`} className={cn(s.group ? "mt-2" : i > 0 && "mt-4 border-t border-line pt-4")}>
                <div className="flex items-center justify-between gap-2">
                  <Title id={`brief-${s.id}`} className={cn("font-display font-bold tracking-tight", s.group ? "text-[1.0625rem]" : "text-xl")}>
                    {s.title}
                  </Title>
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
                ) : s.id === "summary" ? (
                  <Facts lines={s.lines} />
                ) : (
                  <Rows section={s} />
                )}
              </section>
            </Fragment>
          );
        })}
      </div>
    </Section>
  );
}

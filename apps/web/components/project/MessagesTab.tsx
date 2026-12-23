"use client";

import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { useToast } from "@/components/ui/Toast";
import { copyText } from "@/lib/clipboard";
import { TOPICS, topicCounts, type Analysis, type TopicId } from "@/lib/engine";
import { markSent, type Project } from "@/lib/projects";
import { SOURCE_LABEL } from "@/lib/labels";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

type Entry =
  | { kind: "draft"; at: string; id: string; channel: string; text: string; sentAt?: string }
  | { kind: "reply"; at: string; id: string; text: string; source: string };

/** One thread per topic: what you drafted, when you sent it, and the replies you pasted back. */
export function MessagesTab({ project, analysis }: { project: Project; analysis: Analysis }) {
  const counts = topicCounts(analysis);
  const { toast } = useToast();
  const copy = async (text: string) => toast((await copyText(text)) ? "Copied" : "Could not copy.");
  const entries = new Map<TopicId | "General", Entry[]>();
  const add = (t: TopicId | "General", e: Entry) => entries.set(t, [...(entries.get(t) ?? []), e]);
  for (const d of project.drafts ?? []) add(d.topic, { kind: "draft", at: d.at, id: d.id, channel: d.channel, text: d.text, sentAt: d.sentAt });
  project.pastes.forEach((p, i) =>
    add(p.topic ?? "General", { kind: "reply", at: p.at, id: p.id, text: p.text, source: `Paste ${i + 1} · ${SOURCE_LABEL[p.sourceType ?? "plain"]}` }),
  );
  const order: (TopicId | "General")[] = ["General", ...TOPICS];
  const shown = order.filter((t) => entries.has(t));

  return (
    <div className="flex flex-col gap-4">
      <Card tone="lemon">
        <MonoLabel tone="lemon">Threads by topic</MonoLabel>
        <p className="mt-2 text-[0.9375rem]">
          Drafts appear here when you copy or open them from <b>Ask the client</b> (on Overview). Mark one as sent to keep the date.
          Paste the client&apos;s reply with the paste bar and pick the topic, and it lands in the same thread.
        </p>
        <p className="mt-2 flex flex-wrap gap-2 text-[0.875rem]">
          {TOPICS.filter((t) => t !== "Meet").map((t) => (
            <span key={t} className="rounded-chip bg-white/70 px-2 py-1 font-semibold">
              {t}: {counts[t as Exclude<TopicId, "Meet">]} open
            </span>
          ))}
        </p>
      </Card>

      {shown.map((t) => (
        <Card key={t} tone="plain">
          <MonoLabel tone={t === "General" ? "plain" : "lavender"}>{t}</MonoLabel>
          <ol className="mt-3 flex flex-col gap-3">
            {entries
              .get(t)!
              .sort((a, b) => a.at.localeCompare(b.at))
              .map((e) => (
                <li key={e.id} className={"rounded-btn border p-3 " + (e.kind === "draft" ? "border-ink/15 bg-lavender/15" : "border-ink/15 bg-white")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="mono-label">
                      {e.kind === "draft" ? `You drafted · ${e.channel}` : `Reply · ${e.source}`} · {when(e.at)}
                    </span>
                    {e.kind === "draft" ? (
                      e.sentAt ? (
                        <span className="flex items-center gap-2">
                          <Chip status="confirmed" label={`Sent ${when(e.sentAt)}`} />
                          <button type="button" className="min-h-9 text-[0.875rem] font-semibold underline underline-offset-4" onClick={() => markSent(project.id, e.id, false)}>
                            Undo
                          </button>
                        </span>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => markSent(project.id, e.id, true)}>
                          Mark as sent
                        </Button>
                      )
                    ) : null}
                  </div>
                  <p className="mt-2 line-clamp-6 text-[0.9375rem] whitespace-pre-wrap">{e.text}</p>
                  {e.kind === "draft" ? (
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => void copy(e.text)}>Copy again</Button>
                  ) : null}
                </li>
              ))}
          </ol>
        </Card>
      ))}
    </div>
  );
}

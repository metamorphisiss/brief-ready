"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { DEMO_REPLY_PASTE, type NodeResult, type TopicId } from "@/lib/engine";
import { isoDay } from "@/lib/agenda";
import { agreedExtras } from "@/lib/extras";
import { liveQuoteFor } from "@/lib/money";
import { pickNextAction } from "@/lib/nextAction";
import { usePrefs } from "@/lib/prefs";
import { addPaste, useProject, type Project } from "@/lib/projects";
import { useAnalysis } from "@/lib/useAnalysis";
import { AiBar } from "./AiBar";
import { DoThisNext } from "./DoThisNext";
import { HistoryTab } from "./HistoryTab";
import { ShareCard } from "./ShareCard";
import { useSharePolling } from "@/lib/share/client";
import { AiChangedContext } from "./aiContext";
import { BriefCard } from "./BriefCard";
import { AskAbout } from "./AskAbout";
import { AssetsTab } from "./AssetsTab";
import { TodoTab } from "./TodoTab";
import { HostingTab } from "./HostingTab";
import { HandoverTab, usePack } from "@/components/handover/HandoverTab";
import { QuoteCard } from "./QuoteCard";
import { boardSummary } from "@/lib/board";
import { MessagesTab } from "./MessagesTab";
import { OriginalCard } from "./OriginalCard";
import { PasteBar } from "./PasteBar";
import { ProjectHeader } from "./ProjectHeader";
import { ComingUp } from "./ComingUp";
import { CheckIcon, FolderIcon, ImageIcon, MessageIcon, OverviewIcon } from "@/components/ui/icons";
import { StatusGuide } from "@/components/ui/Chip";
import { Section } from "@/components/ui/Section";
import { LookCard, PointsList, SummaryCard } from "./ReviewCards";
import { cn } from "@/lib/cn";

function SubToggle<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex w-fit rounded-btn border border-ink/20 bg-card p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "min-h-9 rounded-chip px-3.5 text-[0.9375rem] font-semibold transition-colors",
            value === o.id ? "bg-ink text-on-dark" : "text-mute hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}


export function ProjectView({ id }: { id: string }) {
  const project = useProject(id);
  const name = project?.name;
  // The name is only known in the browser, so the server sends "Project". Next.js can write that title after
  // this runs, so it is put right again for as long as the project is open. A layout effect stops before the next page's title goes in.
  useLayoutEffect(() => {
    if (!name) return;
    const title = `${name} · BriefReady`;
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [name]);
  if (project === undefined) return <p className="py-20 text-center text-mute">Loading…</p>;
  if (project === null) {
    return (
      <Card className="mx-auto mt-10 max-w-lg text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight">Project not found</h1>
        <p className="mt-2 text-mute">It may have been deleted, or this link belongs to another account.</p>
        <ButtonLink href="/home" variant="dark" className="mt-5">Back to Home</ButtonLink>
      </Card>
    );
  }
  return <Loaded project={project} />;
}

function Loaded({ project }: { project: Project }) {
  const { analysis, rules, ai } = useAnalysis(project);
  const prefs = usePrefs();
  const changed = useMemo(() => new Set(ai.changed), [ai.changed]);
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [scopeView, setScopeView] = useState<"todo" | "checks">("todo");
  const [filesView, setFilesView] = useState<"assets" | "hosting">("assets");
  const [deliveryView, setDeliveryView] = useState<"handover" | "history">("handover");
  const [askTopic, setAskTopic] = useState<TopicId | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // the original conversation stays folded away until asked for
  const [showOriginal, setShowOriginal] = useState(false);

  const byId = analysis.evaluation.byId;
  const pick = (ids: string[]) => ids.map((i) => byId[i]).filter(Boolean) as NodeResult[];
  const selected = selectedId ? (byId[selectedId] ?? null) : null;
  const select = (nid: string) => setSelectedId((cur) => (cur === nid ? null : nid));
  const msgs = useMemo(() => new Map(analysis.clean.messages.map((m) => [m.id, m])), [analysis]);
  const who = (messageId: string) => {
    const m = msgs.get(messageId);
    if (!m) return "";
    const d = m.timestamp ? new Date(m.timestamp) : null;
    const day = d && !Number.isNaN(+d) ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
    return [m.speaker, day].filter(Boolean).join(", ");
  };

  const { behind } = usePack(project, analysis);
  const handoverNeedsAction = project.handover?.link
    ? behind
    : project.stage === "delivered" || project.stage === "paid";

  const now = useMemo(() => new Date(), []);
  const liveQuote = useMemo(() => liveQuoteFor(project, analysis, prefs.quote, now), [project, analysis, prefs.quote, now]);
  const quoteTotal = project.quote?.acceptedTotal !== undefined
    ? project.quote.acceptedTotal + agreedExtras(project)
    : project.quote?.locked?.quote.total ?? liveQuote.total;

  const nextAction = useMemo(
    () => pickNextAction(project, analysis, { today: isoDay(now), quoteTotal, handoverNeedsAction }),
    [project, analysis, now, quoteTotal, handoverNeedsAction],
  );

  function runNextAction() {
    if (nextAction.target === "messages") {
      setAskTopic(nextAction.topic);
      setTab("messages");
      return;
    }
    if (nextAction.target === "delivery") {
      setDeliveryView("handover");
      setTab("delivery");
      return;
    }
    if (nextAction.target === "scope") {
      setScopeView("todo");
      setTab("scope");
      return;
    }
    setTab("overview");
    requestAnimationFrame(() => document.getElementById("quote-card")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const featureNodes = analysis.evaluation.nodes.filter((n) => n.component === 2);
  const pageNodes = analysis.evaluation.nodes.filter((n) => n.component === 1);
  const hasReply = project.pastes.length > 1;
  useSharePolling(project, (n) => toast(`${n} new ${n === 1 ? "answer" : "answers"} from the client link`));

  return (
    <div className="flex flex-col gap-5 pb-6">
      <AiBar project={project} rules={rules} ai={ai} unsure={analysis.evaluation.nodes.filter((n) => n.unsure)} />

      <AiChangedContext.Provider value={changed}>
      <Tabs
        variant="pill"
        value={tab}
        onChange={setTab}
        items={[
          { id: "overview", label: "Overview", icon: <OverviewIcon width={18} height={18} /> },
          { id: "scope", label: "Scope", icon: <CheckIcon width={18} height={18} /> },
          { id: "messages", label: "Messages", icon: <MessageIcon width={18} height={18} /> },
          { id: "files", label: "Files & hosting", icon: <ImageIcon width={18} height={18} /> },
          { id: "delivery", label: "Delivery", icon: <FolderIcon width={18} height={18} /> },
        ]}
      >
        <div className="flex flex-col gap-5">
        <ProjectHeader project={project} readiness={analysis.evaluation.readiness} aiChecked={ai.status === "fresh"} />
        {tab === "overview" ? (
          <div className="flex flex-col gap-5">
            <DoThisNext action={nextAction} onAct={runNextAction} />

            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[56fr_44fr]">
              <div className="flex flex-col gap-5">
                <div className="grid items-start gap-4 sm:grid-cols-3">
                  <SummaryCard title="Deadline" tone="cantaloupe" nodes={pick(["deadline.date"])} selectedId={selectedId} onSelect={select} />
                  <SummaryCard title="Payment" tone="lavender" nodes={pick(["budget.amount", "payment.terms"])} selectedId={selectedId} onSelect={select} />
                  <SummaryCard title="Hosting" tone="lemon" nodes={pick(["hosting.hosting", "hosting.domain"])} selectedId={selectedId} onSelect={select} />
                </div>
                <StatusGuide className="px-1" />
                <PointsList title="Pages and features" nodes={[...pageNodes, ...featureNodes]} selectedId={selectedId} onSelect={select} who={who} onShowOriginal={() => setShowOriginal(true)} />
                <BriefCard project={project} analysis={analysis} />
                <Section key={String(showOriginal)} title="Original conversation" summary="Their exact words" defaultOpen={showOriginal}>
                  <OriginalCard analysis={analysis} selected={selected} onSelect={select} />
                </Section>
              </div>
              {/* one column on small screens: the quote moves up to sit right under "Do this next" */}
              <div className="contents lg:flex lg:flex-col lg:gap-5">
                <div className="order-first min-w-0 lg:order-none">
                  <QuoteCard project={project} analysis={analysis} defaultOpen />
                </div>
                <ShareCard project={project} analysis={analysis} />
                <ComingUp project={project} analysis={analysis} />
                <LookCard analysis={analysis} selectedId={selectedId} onSelect={select} boardNote={boardSummary(project.board)} />
              </div>
            </div>
          </div>
        ) : null}

        {tab === "scope" ? (
          <div className="flex flex-col gap-5">
            <SubToggle
              label="Scope view"
              value={scopeView}
              onChange={setScopeView}
              options={[
                { id: "todo", label: "To-do" },
                { id: "checks", label: "All checks" },
              ]}
            />
            {scopeView === "todo" ? (
              <TodoTab project={project} analysis={analysis} />
            ) : (
              <>
                <StatusGuide className="px-1" />
                <PointsList title="Everything the tree checks" nodes={analysis.evaluation.nodes} selectedId={selectedId} onSelect={select} who={who} />
              </>
            )}
          </div>
        ) : null}

        {tab === "messages" ? (
          <div className="flex flex-col gap-5">
            <AskAbout key={askTopic ?? "default"} project={project} analysis={analysis} defaultTopic={askTopic} />
            <MessagesTab project={project} analysis={analysis} />
          </div>
        ) : null}

        {tab === "files" ? (
          <div className="flex flex-col gap-5">
            <SubToggle
              label="Files and hosting view"
              value={filesView}
              onChange={setFilesView}
              options={[
                { id: "assets", label: "Assets" },
                { id: "hosting", label: "Hosting and domain" },
              ]}
            />
            {filesView === "assets" ? (
              <AssetsTab project={project} analysis={analysis} />
            ) : (
              <HostingTab project={project} analysis={analysis} />
            )}
          </div>
        ) : null}

        {tab === "delivery" ? (
          <div className="flex flex-col gap-5">
            <SubToggle
              label="Delivery view"
              value={deliveryView}
              onChange={setDeliveryView}
              options={[
                { id: "handover", label: "Handover" },
                { id: "history", label: "History" },
              ]}
            />
            {deliveryView === "handover" ? (
              <HandoverTab
                project={project}
                analysis={analysis}
                onOpenHosting={() => {
                  setFilesView("hosting");
                  setTab("files");
                }}
              />
            ) : (
              <HistoryTab project={project} analysis={analysis} />
            )}
          </div>
        ) : null}
        </div>
      </Tabs>
      </AiChangedContext.Provider>

      <PasteBar
        knownRoles={project.roles}
        helper={project.demo && !hasReply ? { label: "Fill in the client's reply", text: DEMO_REPLY_PASTE } : undefined}
        onAnalyse={(r) => {
          addPaste(project.id, { text: r.text, sourceType: r.sourceType, restore: r.restore.length ? r.restore : undefined, topic: r.topic }, r.roles);
          toast("Added. Review updated.");
        }}
      />
    </div>
  );
}

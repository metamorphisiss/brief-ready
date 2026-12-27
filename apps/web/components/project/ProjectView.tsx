"use client";

import { useMemo, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { DEMO_REPLY_PASTE, type NodeResult } from "@/lib/engine";
import { addPaste, useProject, type Project } from "@/lib/projects";
import { useAnalysis } from "@/lib/useAnalysis";
import { AiBar } from "./AiBar";
import { HistoryTab } from "./HistoryTab";
import { ShareCard } from "./ShareCard";
import { useSharePolling } from "@/lib/share/client";
import { AiChangedContext } from "./aiContext";
import { BriefCard } from "./BriefCard";
import { AskAbout } from "./AskAbout";
import { AssetsTab } from "./AssetsTab";
import { TodoTab } from "./TodoTab";
import { HostingTab } from "./HostingTab";
import { HandoverBanner, HandoverTab } from "@/components/handover/HandoverTab";
import { QuoteCard } from "./QuoteCard";
import { boardSummary } from "@/lib/board";
import { MessagesTab } from "./MessagesTab";
import { OriginalCard } from "./OriginalCard";
import { PasteBar } from "./PasteBar";
import { ProjectHeader } from "./ProjectHeader";
import { ComingUp } from "./ComingUp";
import { CheckIcon, FeaturesIcon, FolderIcon, GlobeIcon, ImageIcon, MessageIcon, OverviewIcon, ClockIcon } from "@/components/ui/icons";
import { StatusGuide } from "@/components/ui/Chip";
import { Section } from "@/components/ui/Section";
import { LookCard, PointsList, SummaryCard } from "./ReviewCards";


export function ProjectView({ id }: { id: string }) {
  const project = useProject(id);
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
  const { analysis, rules, ai, ms } = useAnalysis(project);
  const changed = useMemo(() => new Set(ai.changed), [ai.changed]);
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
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
          { id: "todo", label: "To-do", icon: <CheckIcon width={18} height={18} /> },
          { id: "features", label: "Features", icon: <FeaturesIcon width={18} height={18} /> },
          { id: "messages", label: "Messages", icon: <MessageIcon width={18} height={18} /> },
          { id: "assets", label: "Assets", icon: <ImageIcon width={18} height={18} /> },
          { id: "hosting", label: "Hosting and domain", icon: <GlobeIcon width={18} height={18} /> },
          { id: "handover", label: "Handover", icon: <FolderIcon width={18} height={18} /> },
          { id: "history", label: "History", icon: <ClockIcon width={18} height={18} /> },
        ]}
      >
        <div className="flex flex-col gap-5">
        <ProjectHeader project={project} readiness={analysis.evaluation.readiness} ms={ms} />
        {tab !== "handover" ? <HandoverBanner project={project} analysis={analysis} onOpen={() => setTab("handover")} /> : null}
        {tab === "overview" || tab === "features" ? <StatusGuide className="px-1" /> : null}
        {tab === "overview" ? (
          <div className="flex flex-col gap-5">
          <div className="grid items-start gap-4 md:grid-cols-3">
              <SummaryCard title="Deadline" tone="cantaloupe" nodes={pick(["deadline.date"])} selectedId={selectedId} onSelect={select} />
              <SummaryCard title="Payment" tone="lavender" nodes={pick(["budget.amount", "payment.terms"])} selectedId={selectedId} onSelect={select} />
              <SummaryCard title="Hosting" tone="lemon" nodes={pick(["hosting.hosting", "hosting.domain"])} selectedId={selectedId} onSelect={select} />
            </div>
          <AskAbout project={project} analysis={analysis} />
          <div className="grid items-start gap-5 lg:grid-cols-[60fr_40fr]">
            <div className="flex flex-col gap-6">
              <PointsList title="Pages and features" nodes={[...pageNodes, ...featureNodes]} selectedId={selectedId} onSelect={select} who={who} onShowOriginal={() => setShowOriginal(true)} />
              <BriefCard project={project} analysis={analysis} />
              <Section key={String(showOriginal)} title="Original conversation" summary="Their exact words" defaultOpen={showOriginal}>
                <OriginalCard analysis={analysis} selected={selected} onSelect={select} />
              </Section>
            </div>
            <div className="flex flex-col gap-6 lg:self-start">
              <ComingUp project={project} analysis={analysis} />
              <ShareCard project={project} analysis={analysis} />
              <LookCard analysis={analysis} selectedId={selectedId} onSelect={select} boardNote={boardSummary(project.board)} />
              <QuoteCard project={project} analysis={analysis} />
            </div>
          </div>
          </div>
        ) : null}

        {tab === "features" ? (
          <PointsList title="Everything the tree checks" nodes={analysis.evaluation.nodes} selectedId={selectedId} onSelect={select} who={who} />
        ) : null}

        {tab === "todo" ? <TodoTab project={project} analysis={analysis} /> : null}

        {tab === "messages" ? <MessagesTab project={project} analysis={analysis} /> : null}

        {tab === "history" ? <HistoryTab project={project} analysis={analysis} /> : null}

        {tab === "assets" ? <AssetsTab project={project} analysis={analysis} /> : null}

        {tab === "hosting" ? <HostingTab project={project} analysis={analysis} /> : null}

        {tab === "handover" ? <HandoverTab project={project} analysis={analysis} onOpenHosting={() => setTab("hosting")} /> : null}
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

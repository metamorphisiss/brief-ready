"use client";

import { MessageSheet } from "@/components/project/MessageSheet";
import { useToast } from "@/components/ui/Toast";
import type { Channel, NodeResult } from "@/lib/engine";
import { settleMessage } from "@/lib/paymentReminder";
import { logDraft, markSent, readProjects, type Project } from "@/lib/projects";

/** Asks the client about the points that could hold up a payment. Kept in Messages like any other question. */
export function SettleSheet({ project, points, onClose }: { project: Project; points: NodeResult[]; onClose: () => void }) {
  const { toast } = useToast();
  const find = (text: string) => readProjects().find((p) => p.id === project.id)?.drafts?.find((d) => !d.sentAt && d.text === text);
  const keep = (text: string, channel: Channel) => {
    if (!find(text)) logDraft(project.id, { topic: "Payment", channel, text });
  };
  return (
    <MessageSheet
      title="Ask the client"
      clientName={project.clientName}
      subjectName={project.name}
      contact={project.contact}
      write={(base) => settleMessage({ ...base, points })}
      onUsed={keep}
      onSent={(text, channel) => {
        keep(text, channel);
        const draft = find(text);
        if (draft) markSent(project.id, draft.id, true);
        toast("Saved in Messages as sent. Paste their reply when it comes.");
        onClose();
      }}
      onClose={onClose}
    />
  );
}

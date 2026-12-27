import { milestoneState, openQuestions, TOPICS, type Analysis, type TopicId } from "@/lib/engine";
import { inr } from "@/lib/money";
import type { Project } from "@/lib/projects";

export type NextActionTarget = "quote" | "messages" | "delivery" | "scope";

export interface NextAction {
  title: string;
  detail: string;
  cta: string;
  target: NextActionTarget;
  topic?: TopicId;
}

const who = (clientName?: string) => clientName?.trim() || "the client";

/** Picks the single clearest action to take next on a project. */
export function pickNextAction(
  project: Project,
  analysis: Analysis,
  opts: { today: string; quoteTotal: number; handoverNeedsAction: boolean },
): NextAction {
  const client = who(project.clientName);
  const accepted = project.quote?.acceptedTotal !== undefined;

  // 1. Overdue payment comes first.
  const overdueRows = (project.plan ?? []).filter((m) => milestoneState(m, opts.today) === "overdue");
  if (overdueRows.length > 0) {
    const overdue = overdueRows.reduce((sum, m) => sum + m.amount, 0);
    return {
      title: `Follow up with ${client} about ${inr(overdue)}`,
      detail: overdueRows.length === 1 ? "One payment is past its due date." : `${overdueRows.length} payments are past their due date.`,
      cta: "Open payment plan",
      target: "quote",
    };
  }

  // 2. Delivered/paid project without an up-to-date handover page.
  if (opts.handoverNeedsAction) {
    const hasLink = Boolean(project.handover?.link);
    return {
      title: hasLink ? `Update ${client}'s handover page` : `Send ${client} the handover pack`,
      detail: hasLink
        ? "Something changed since you last shared the handover page."
        : "Put the agreed scope, files, hosting and remaining payment on one page.",
      cta: hasLink ? "Check and update" : "Create handover pack",
      target: "delivery",
    };
  }

  // 3. Open blocking questions (prioritize Payment first, then busiest topic).
  const openByTopic = (TOPICS.filter((t) => t !== "Meet") as Exclude<TopicId, "Meet">[]).map((topic) => ({
    topic,
    nodes: openQuestions(analysis, topic),
  }));
  const withBlocking = openByTopic
    .map((entry) => ({ ...entry, blocking: entry.nodes.filter((n) => n.blocks) }))
    .filter((entry) => entry.blocking.length > 0);

  if (withBlocking.length > 0) {
    const payment = withBlocking.find((e) => e.topic === "Payment");
    const chosen = payment ?? withBlocking.sort((a, b) => b.blocking.length - a.blocking.length)[0];
    const top = chosen.blocking[0];
    const more = chosen.blocking.length - 1;
    return {
      title: `Ask ${client} about ${top.label.toLowerCase()}`,
      detail: more > 0 ? `Plus ${more} more open ${more === 1 ? "question" : "questions"} in ${chosen.topic}.` : accepted ? "Still open, though the quote is accepted. Settle it before you deliver." : "Settle this before locking the quote.",
      cta: "Write message",
      target: "messages",
      topic: chosen.topic,
    };
  }

  // 4. Quote sent and waiting on client reply.
  if (project.quote?.sentAt && !accepted) {
    return {
      title: `Follow up with ${client} on the quote`,
      detail: `Sent ${new Date(project.quote.sentAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} — waiting on their reply.`,
      cta: "Review quote",
      target: "quote",
    };
  }

  // 5. Quote ready to send.
  if (!accepted && opts.quoteTotal > 0) {
    return {
      title: `Send ${client} the quote`,
      detail: `Your key points are settled. Review ${inr(opts.quoteTotal)} and mark it as sent.`,
      cta: "Review quote",
      target: "quote",
    };
  }

  // 6. Anything non-blocking still open, else all caught up.
  const anyOpen = openByTopic.find((e) => e.nodes.length > 0);
  if (anyOpen) {
    return {
      title: `Check ${anyOpen.nodes[0].label.toLowerCase()} with ${client}`,
      detail: `${anyOpen.nodes.length} optional ${anyOpen.nodes.length === 1 ? "detail is" : "details are"} still open.`,
      cta: "Write message",
      target: "messages",
      topic: anyOpen.topic,
    };
  }

  return {
    title: "You're all caught up",
    detail: "Every key point is settled. Track remaining tasks in Scope.",
    cta: "Open scope",
    target: "scope",
  };
}

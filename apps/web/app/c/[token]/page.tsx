import { ClientAnswerForm } from "@/components/share/ClientAnswerForm";
import { lookup } from "@/lib/share/server";

export const metadata = { title: "A few questions", description: "A few quick questions about your project. Open the link to answer.", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const MESSAGE = {
  missing: ["This link doesn't work", "It may have been mistyped. Please ask the sender for a new link."],
  revoked: ["This link was turned off", "The sender stopped sharing it. Please ask them for a new one."],
  expired: ["This link has expired", "Please ask the sender for a new link."],
} as const;

/** Public client page: mobile-first, shows only the questions the freelancer chose to share. */
export default async function ClientPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await lookup(token);

  if (found.status !== "ok") {
    const [title, body] = MESSAGE[found.status];
    return (
      <main className="grid min-h-dvh place-items-center bg-paper p-6">
        <div className="max-w-md rounded-panel bg-lemon p-8 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-3 text-[1.0625rem]">{body}</p>
        </div>
      </main>
    );
  }
  const { share } = found;
  return (
    <main className="min-h-dvh bg-paper px-4 py-8">
      <div className="mx-auto max-w-xl">
        <p className="font-mono text-[0.875rem] font-semibold tracking-[0.08em] uppercase text-mute">BriefReady</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.04em]">
          {share.fromName ? `${share.fromName} has a few questions` : "A few quick questions"}
        </h1>
        <p className="mt-2 text-[1.0625rem] text-mute">A short answer is fine. Skip anything you are not sure about yet.</p>
        <ClientAnswerForm token={token} questions={share.questions.map(({ id, label, text }) => ({ id, label, text }))} />
      </div>
    </main>
  );
}

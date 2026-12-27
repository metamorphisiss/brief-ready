import type { Metadata } from "next";
import { PackView } from "@/components/handover/PackView";
import { PrintButton } from "@/components/handover/PrintButton";
import { Wordmark } from "@/components/Wordmark";
import { openPack } from "@/lib/handover/server";

// the address is the key to the page, so it is kept from search engines and from the sites it links to
export const metadata: Metadata = { title: "Your handover pack", description: "Your finished project: files, payments and what was agreed, in one place.", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

const MESSAGE = {
  missing: ["This link doesn't work", "It may have been mistyped. Please ask the sender for a new link."],
  revoked: ["This page was turned off", "The sender stopped sharing it. Please ask them for a new link."],
  expired: ["This page has expired", "Please ask the sender to renew it. The link will then work again."],
} as const;

/** Public client page: everything about a finished project in one place. No account; the token is the key. */
export default async function HandoverPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await openPack(token);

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
  return (
    <main className="min-h-dvh bg-paper px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Wordmark />
          <PrintButton />
        </div>
        <PackView pack={found.pack} />
      </div>
    </main>
  );
}

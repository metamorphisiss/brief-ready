import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/Wordmark";

/** Ink side panel (desktop) + paper form column. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="grain on-dark relative hidden overflow-hidden bg-ink p-12 text-on-dark md:flex md:flex-col md:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-[520px] rounded-full bg-cantaloupe/30 blur-3xl"
        />
        <Link href="/" className="relative">
          <Wordmark dark />
        </Link>
        <div className="relative">
          <p className="font-display text-5xl leading-[1.02] font-bold tracking-[-0.04em]">
            Never let an assumption pass as a requirement.
          </p>
          <p className="mt-5 max-w-sm text-lg text-on-dark-mute">
            Paste what your client sent. See what was confirmed, what&apos;s unclear and what&apos;s missing.
          </p>
        </div>
        <div className="relative flex gap-2" aria-hidden>
          <span className="size-3 rounded-full bg-lavender" />
          <span className="size-3 rounded-full bg-lemon" />
          <span className="size-3 rounded-full bg-cantaloupe" />
          <span className="size-3 rounded-full bg-watermelon" />
        </div>
      </aside>
      <section className="flex items-center justify-center px-6 py-12">{children}</section>
    </main>
  );
}

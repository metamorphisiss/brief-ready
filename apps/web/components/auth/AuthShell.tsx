import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/Wordmark";

/** Login and signup: one teal ground, the pitch on the left, the form on a cream sheet. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="page-x grid min-h-dvh items-stretch gap-10 py-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <aside className="hidden md:flex md:flex-col md:justify-between">
        <Link href="/" className="self-start">
          <Wordmark />
        </Link>
        <div>
          <p className="font-display text-[clamp(2.75rem,4.4vw,5.25rem)] leading-[1.02] font-extrabold tracking-[-0.04em]">
            Never let an <span className="text-watermelon-text">assumption</span> pass as a requirement.
          </p>
          <p className="mt-6 max-w-md text-xl text-mute">
            Paste what your client sent. See what was confirmed, what&apos;s unclear and what&apos;s missing.
          </p>
        </div>
        <div className="flex gap-2" aria-hidden>
          <span className="size-3 rounded-full bg-lavender" />
          <span className="size-3 rounded-full bg-lemon" />
          <span className="size-3 rounded-full bg-cantaloupe" />
          <span className="size-3 rounded-full bg-watermelon" />
        </div>
      </aside>
      <section className="panel-cream flex items-center justify-center rounded-panel px-6 py-12 md:px-12">{children}</section>
    </main>
  );
}

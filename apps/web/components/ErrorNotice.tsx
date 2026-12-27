"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";

/** What a page shows when it breaks. The error itself goes to the console, not to the reader. */
export function ErrorNotice({ error, retry, home }: { error: unknown; retry: () => void; home: { href: string; label: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="panel-cream mx-auto w-full max-w-lg rounded-panel border border-line p-8 text-center md:p-12">
      <h1 className="font-display text-4xl font-bold tracking-[-0.04em]">Something went wrong</h1>
      <p className="mt-3 text-[1.0625rem] text-mute">This page could not be shown. Try again, and if it keeps happening, reload the page or come back in a few minutes.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button variant="dark" onClick={() => retry()}>Try again</Button>
        <ButtonLink href={home.href} variant="outline">{home.label}</ButtonLink>
      </div>
    </div>
  );
}

"use client";

import { ErrorNotice } from "@/components/ErrorNotice";
import "./globals.css";

/** Only when the root layout itself breaks: this replaces it, so it brings its own document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · BriefReady</title>
        <main className="grid min-h-dvh place-items-center p-6">
          <ErrorNotice error={error} retry={retry} home={{ href: "/", label: "Start page" }} />
        </main>
      </body>
    </html>
  );
}

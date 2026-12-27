"use client";

import { ErrorNotice } from "@/components/ErrorNotice";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <ErrorNotice error={error} retry={retry} home={{ href: "/", label: "Start page" }} />
    </main>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { Card, MonoLabel } from "@/components/ui/Card";
import { setAiPrefs, useAiPrefs, type AiMode } from "@/lib/ai/prefs";
import { cn } from "@/lib/cn";

const OPTIONS: { id: AiMode; label: string }[] = [
  { id: "hosted", label: "Free chain" },
  { id: "own", label: "My own key" },
  { id: "local", label: "Local model" },
  { id: "off", label: "Off" },
];

/** The AI check choice, in view on Home so it does not hide in Settings. */
export function AiStrip() {
  const router = useRouter();
  const { mode } = useAiPrefs();
  return (
    <Card tone="lavender" className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <MonoLabel tone="lavender">AI check</MonoLabel>
      <p className="min-w-0 flex-1 basis-72 text-[1rem]">Finds what the rules could not, and only keeps what it can quote from your client.</p>
      <div role="radiogroup" aria-label="How the AI check runs" className="flex flex-wrap gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={mode === o.id}
            onClick={() => {
              setAiPrefs({ mode: o.id });
              // these two need details filled in before they work
              if (o.id === "own" || o.id === "local") router.push("/settings");
            }}
            className={cn("min-h-11 rounded-full border px-4 text-[0.9375rem] font-semibold transition-colors", mode === o.id ? "border-watermelon bg-watermelon text-ink" : "border-ink/25 bg-card hover:border-ink")}
          >
            {o.label}
          </button>
        ))}
      </div>
    </Card>
  );
}

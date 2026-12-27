"use client";

import { Button } from "@/components/ui/Button";
import { MonoLabel } from "@/components/ui/Card";
import type { NextAction } from "@/lib/nextAction";

/** The single highlighted next step at the top of a project. */
export function DoThisNext({ action, onAct }: { action: NextAction; onAct: () => void }) {
  const calm = action.target === "scope";
  return (
    <section
      aria-label="Do this next"
      className={
        "flex flex-wrap items-center justify-between gap-4 rounded-card border p-5 md:px-7 " +
        (calm ? "border-line panel-cream" : "border-ink/15 bg-cantaloupe text-ink")
      }
    >
      <div className="min-w-0 flex-1 basis-64">
        <MonoLabel tone={calm ? undefined : "plain"}>Do this next</MonoLabel>
        <h2 className="mt-1 font-display text-[1.5rem] leading-tight font-bold tracking-tight md:text-[1.75rem]">
          {action.title}
        </h2>
        <p className={"mt-1 text-[0.9375rem] " + (calm ? "text-mute" : "text-ink/80")}>{action.detail}</p>
      </div>
      <Button variant="dark" onClick={onAct}>
        {action.cta}
      </Button>
    </section>
  );
}

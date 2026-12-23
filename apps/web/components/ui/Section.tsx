"use client";

import { useState, type ReactNode } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** A cream sheet that shows its title and a short summary, and opens on click. */
export function Section({
  title,
  summary,
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section aria-label={title} className={cn("panel-cream rounded-card border border-line", className)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-16 w-full items-center justify-between gap-4 px-5 py-3 text-left">
        <span className="font-display text-[1.3125rem] leading-tight font-bold tracking-tight">{title}</span>
        <span className="flex items-center gap-3 text-[0.875rem] font-semibold text-mute">
          {summary}
          <ChevronDownIcon width={20} height={20} className={cn("shrink-0 text-ink transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open ? <div className="border-t border-line px-5 py-4">{children}</div> : null}
    </section>
  );
}

"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TabItem = { id: string; label: string; icon?: ReactNode };

/** Controlled tabs with arrow-key navigation. Active tab: ink text, watermelon underline. */
export function Tabs({
  items,
  value,
  onChange,
  children,
  className,
  variant = "line",
}: {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** Panel for the active tab */
  children?: ReactNode;
  className?: string;
  /** "pill": rounded buttons with icons, black when active (the project page). "line": underline tabs. */
  variant?: "line" | "pill";
}) {
  const uid = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const list = useRef<HTMLDivElement>(null);

  // On a narrow screen the row scrolls sideways: keep the active tab in view (moves the row only, never the page).
  useEffect(() => {
    const row = list.current;
    const tab = refs.current[value];
    if (!row || !tab) return;
    const r = row.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    row.scrollLeft += t.left + t.width / 2 - (r.left + r.width / 2);
  }, [value]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const i = items.findIndex((t) => t.id === value);
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % items.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    onChange(items[next].id);
    refs.current[items[next].id]?.focus();
  }

  return (
    <div className={className}>
      <div
        ref={list}
        role="tablist"
        onKeyDown={onKey}
        className={cn("flex overflow-x-auto [scrollbar-width:none]", variant === "pill" ? "gap-2 pb-1" : "gap-1 border-b border-line")}
      >
        {items.map((t) => {
          const active = t.id === value;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              role="tab"
              id={`${uid}-tab-${t.id}`}
              aria-selected={active}
              aria-controls={`${uid}-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={cn(
                variant === "pill"
                  ? "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-[0.9688rem] font-semibold transition-colors " +
                      (active ? "border-ink bg-ink text-on-dark" : "border-ink/25 bg-card hover:border-ink")
                  : "-mb-px min-h-11 shrink-0 border-b-[0.1875rem] px-4 text-[0.9688rem] transition-colors " +
                      (active ? "border-watermelon font-semibold text-ink" : "border-transparent font-medium text-mute hover:text-ink"),
              )}
            >
              {t.icon}
              {t.label}
            </button>
          );
        })}
      </div>
      {children ? (
        <div
          role="tabpanel"
          id={`${uid}-panel-${value}`}
          aria-labelledby={`${uid}-tab-${value}`}
          className="pt-5"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

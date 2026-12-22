import type { ReactNode } from "react";

/**
 * CSS-only tooltip: opens on hover and on keyboard focus of the trigger.
 * The trigger must be focusable (a button or link) and is described by the tip.
 */
export function Tooltip({
  id,
  tip,
  children,
}: {
  id: string;
  tip: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="group relative inline-flex" aria-describedby={id}>
      {children}
      <span
        role="tooltip"
        id={id}
        className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 w-max max-w-64 -translate-x-1/2 translate-y-1 rounded-btn border border-line bg-card px-3 py-2 text-sm leading-snug text-ink opacity-0 shadow-md transition duration-150 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
      >
        {tip}
      </span>
    </span>
  );
}

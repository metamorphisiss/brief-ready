import { cn } from "@/lib/cn";

export type ChipStatus =
  | "confirmed"
  | "unclear"
  | "missing"
  | "ruled_out"
  | "new"
  | "changed"
  | "conflict"
  | "removed";

/** A dot per status. The shape differs as well as the colour: solid, half, hollow, dash. */
const config: Record<ChipStatus, { label: string; dot: string }> = {
  confirmed: { label: "Confirmed", dot: "bg-[var(--dot-ok)]" },
  unclear: { label: "Unclear", dot: "border-2 border-[var(--dot-warn)] bg-[linear-gradient(90deg,var(--dot-warn)_50%,transparent_50%)]" },
  missing: { label: "Missing", dot: "border-2 border-dashed border-watermelon-text" },
  ruled_out: { label: "Not applicable", dot: "!h-1 rounded-sm bg-[var(--dot-off)]" },
  new: { label: "New", dot: "bg-[var(--dot-ok)]" },
  changed: { label: "Changed", dot: "bg-[var(--dot-warn)]" },
  conflict: { label: "Conflict", dot: "bg-watermelon" },
  removed: { label: "Removed", dot: "!h-1 rounded-sm bg-[var(--dot-off)]" },
};

/** The status in a word, for places that have room to say it. */
export const statusWord = (s: ChipStatus) => config[s].label;

export function StatusDot({ status, className }: { status: ChipStatus; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-3.5 shrink-0 rounded-full", config[status].dot, className)} />;
}

export function Chip({
  status,
  label,
  className,
}: {
  status: ChipStatus;
  /** Extra words that carry more than the status, e.g. "Asked 8 Jan". Without it only the dot shows. */
  label?: string;
  className?: string;
}) {
  const c = config[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[0.875rem] leading-none font-semibold", className)} title={label ?? c.label}>
      <StatusDot status={status} />
      {label ?? <span className="sr-only">{c.label}</span>}
    </span>
  );
}

/** Marks the ready-made projects in the shared demo account. */
export function DemoTag({ className }: { className?: string }) {
  return <span className={cn("shrink-0 rounded-full border border-ink bg-lemon px-3 py-1 text-[0.875rem] font-semibold text-ink", className)}>Demo</span>;
}

/** The key to the dots, shown once at the top of a page. */
export function StatusGuide({ className }: { className?: string }) {
  return (
    <ul aria-label="What the dots mean" className={cn("flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.875rem] text-mute", className)}>
      {(["confirmed", "unclear", "missing", "ruled_out"] as const).map((s) => (
        <li key={s} className="flex items-center gap-2">
          <StatusDot status={s} />
          {config[s].label}
        </li>
      ))}
    </ul>
  );
}

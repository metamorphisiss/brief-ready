import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AlertIcon, BanIcon, ChangedIcon, CheckIcon, DashIcon, PlusIcon, QuestionIcon } from "./icons";

export type ChipStatus =
  | "confirmed"
  | "unclear"
  | "missing"
  | "ruled_out"
  | "new"
  | "changed"
  | "conflict"
  | "removed";

/** One meaning per colour; always a text label and an icon, never colour alone. */
const config: Record<ChipStatus, { label: string; className: string; icon: ReactNode }> = {
  confirmed: {
    label: "Confirmed",
    className: "bg-[var(--chip-confirmed-bg)] text-[var(--chip-confirmed-fg)]",
    icon: <CheckIcon />,
  },
  unclear: {
    label: "Unclear",
    className: "bg-[var(--chip-unclear-bg)] text-[var(--chip-unclear-fg)]",
    icon: <QuestionIcon />,
  },
  // Missing is a dashed outline with no colour fill
  missing: {
    label: "Missing",
    className: "border-[1.5px] border-dashed border-mute/60 text-mute",
    icon: <DashIcon />,
  },
  ruled_out: {
    label: "Not applicable",
    className: "border border-ink/25 bg-ink/5 text-ink",
    icon: <BanIcon />,
  },
  new: {
    label: "New",
    className: "bg-[var(--chip-new-bg)] text-[var(--chip-new-fg)]",
    icon: <PlusIcon />,
  },
  changed: {
    label: "Changed",
    className: "bg-[var(--chip-changed-bg)] text-[var(--chip-changed-fg)]",
    icon: <ChangedIcon />,
  },
  conflict: {
    label: "Conflict",
    className: "bg-[var(--chip-conflict-bg)] text-[var(--chip-conflict-fg)]",
    icon: <AlertIcon />,
  },
  removed: {
    label: "Removed",
    className: "border border-mute/40 text-mute line-through",
    icon: <DashIcon />,
  },
};

export function Chip({
  status,
  label,
  className,
}: {
  status: ChipStatus;
  /** Override the default text, e.g. "2 of 3" */
  label?: string;
  className?: string;
}) {
  const c = config[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-chip px-2.5 py-1 text-[13px] leading-none font-semibold",
        c.className,
        className,
      )}
    >
      <span className="[&>svg]:size-3.5">{c.icon}</span>
      {label ?? c.label}
    </span>
  );
}

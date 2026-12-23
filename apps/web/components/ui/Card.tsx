import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "plain" | "lavender" | "lemon" | "cantaloupe" | "watermelon";

/** Palette tints: each tone is the brand colour at ~40% over the paper, with a hairline ink border. */
export const toneClasses: Record<Tone, string> = {
  plain: "bg-white/80 border-line",
  lavender: "bg-card border-lavender/35",
  lemon: "bg-card border-line",
  cantaloupe: "bg-card border-cantaloupe/35",
  watermelon: "bg-card border-watermelon/40",
};

/** Solid brand-colour pill used as a card's label. */
export const pillClasses: Record<Tone, string> = {
  plain: "bg-ink text-on-dark",
  lavender: "bg-lavender text-ink",
  lemon: "bg-lemon text-ink",
  cantaloupe: "bg-cantaloupe text-ink",
  watermelon: "bg-watermelon text-ink",
};

/** Card: tinted with a palette colour (or plain white), hairline border, no shadow. */
export function Card({ className, tone = "plain", ...props }: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) {
  return <div className={cn("panel-cream rounded-card border p-5", toneClasses[tone], className)} {...props} />;
}

/** Dark panel (ink) with optional film grain, e.g. the Ask about panel. */
export function DarkPanel({
  className,
  grain = true,
  ...props
}: HTMLAttributes<HTMLDivElement> & { grain?: boolean }) {
  return (
    <div
      className={cn(
        "on-dark relative rounded-panel bg-ink p-5 text-on-dark",
        grain && "grain",
        className,
      )}
      {...props}
    />
  );
}

export function MonoLabel({
  children,
  className,
  tone,
}: {
  children: ReactNode;
  className?: string;
  /** Show the label as a solid brand-colour pill. */
  tone?: Tone;
}) {
  if (tone) {
    return (
      <div className={cn("inline-flex w-fit rounded-chip px-2.5 py-1 font-mono text-[12px] font-semibold tracking-[0.06em] uppercase", pillClasses[tone], className)}>
        {children}
      </div>
    );
  }
  return <div className={cn("mono-label", className)}>{children}</div>;
}

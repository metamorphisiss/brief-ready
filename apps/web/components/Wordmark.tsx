import { cn } from "@/lib/cn";

/** "Brief" in the surface colour, "Ready" in watermelon. */
export function Wordmark({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span
      className={cn(
        "font-display text-[26px] leading-none font-bold tracking-[-0.045em]",
        dark ? "text-on-dark" : "text-ink",
        className,
      )}
    >
      Brief<span className="text-watermelon">Ready</span>
    </span>
  );
}

import { LogoMark } from "@/components/Logo";
import { cn } from "@/lib/cn";

/** "Brief" in the surface colour, "Ready" in watermelon. */
export function Wordmark({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-display text-[1.625rem] leading-none font-bold tracking-[-0.045em]",
        dark ? "text-on-dark" : "text-ink",
        className,
      )}
    >
      <LogoMark />
      <span>
        Brief<span className="text-watermelon">Ready</span>
      </span>
    </span>
  );
}

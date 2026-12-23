import { cn } from "@/lib/cn";

/** The mark: a client's message with a tick on it. Same drawing as app/icon.svg (the browser tab). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("inline-block size-[1.25em] shrink-0", className)}>
      <rect width="32" height="32" rx="9" fill="var(--watermelon)" />
      <path d="M8 6.5h16a3.5 3.5 0 0 1 3.5 3.5v8.5a3.5 3.5 0 0 1-3.5 3.5h-9l-6.5 5v-5H8a3.5 3.5 0 0 1-3.5-3.5V10A3.5 3.5 0 0 1 8 6.5z" fill="var(--cream)" />
      <path d="M11 14.5l3.5 3.5 6.5-7" fill="none" stroke="var(--deep)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

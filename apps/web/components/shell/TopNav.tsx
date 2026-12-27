"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { ChartIcon, HomeIcon, RupeeIcon, SettingsIcon } from "@/components/ui/icons";

const items = [
  { href: "/home", label: "Home", Icon: HomeIcon },
  { href: "/earnings", label: "Earnings", Icon: ChartIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Centred pill navigation, as in the layout reference. Hidden on phones, where the bottom tab bar takes over. */
export function TopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden items-center gap-2 md:flex">
      {items.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href) || (href === "/home" && pathname.startsWith("/p/"));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-[1rem] lg:px-5 font-semibold transition-colors",
              active ? "border-watermelon bg-watermelon text-ink" : "border-ink/25 bg-card hover:border-ink hover:bg-white",
            )}
          >
            <Icon width={20} height={20} className="hidden lg:block" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Beside "New project": price a message first, before it is a project. On phones it stays in the bottom tab bar. */
export function NewQuoteLink() {
  const active = isActive(usePathname(), "/quote");
  return (
    <Link
      href="/quote"
      aria-current={active ? "page" : undefined}
      className={cn(
        // panel-cream only for its light colours; the bar around it is dark
        "panel-cream hidden min-h-11 items-center gap-2 rounded-full bg-paper px-3 text-[1rem] font-semibold whitespace-nowrap text-ink hover:brightness-95 focus-visible:outline-watermelon md:inline-flex lg:px-5",
        active && "ring-2 ring-watermelon",
      )}
    >
      <RupeeIcon width={20} height={20} className="hidden lg:block" />
      New quote
    </Link>
  );
}

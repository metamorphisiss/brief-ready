"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { ChartIcon, HomeIcon, PlusIcon, SettingsIcon } from "@/components/ui/icons";

const items = [
  { href: "/home", label: "Home", Icon: HomeIcon },
  { href: "/earnings", label: "Earnings", Icon: ChartIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Phones: a bottom tab bar with a centre "+". On desktop the top bar carries the navigation. */
export function Rail() {
  const pathname = usePathname();

  return (
    <>
      <nav
        aria-label="Main"
        className="grain on-dark fixed inset-x-0 bottom-0 z-30 grid h-[4.25rem] grid-cols-4 items-center bg-ink px-2 md:hidden"
      >
        {[items[0], items[1]].map(({ href, label, Icon }) => (
          <TabLink key={href} href={href} label={label} active={isActive(pathname, href)}>
            <Icon width={22} height={22} />
          </TabLink>
        ))}
        <Link
          href="/new"
          aria-label="New project"
          className="mx-auto -mt-6 grid size-14 place-items-center rounded-full bg-watermelon text-ink shadow-lg"
        >
          <PlusIcon width={26} height={26} />
        </Link>
        <TabLink href={items[2].href} label={items[2].label} active={isActive(pathname, items[2].href)}>
          <SettingsIcon width={22} height={22} />
        </TabLink>
      </nav>
    </>
  );
}

function TabLink({
  href,
  label,
  active,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 flex-col items-center justify-center gap-0.5 text-[0.875rem] font-medium",
        active ? "text-on-dark" : "text-on-dark/55",
      )}
    >
      {children}
      {label}
    </Link>
  );
}

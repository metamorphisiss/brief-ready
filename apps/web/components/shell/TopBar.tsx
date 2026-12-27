import { signOut } from "@/app/(auth)/actions";
import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { Chip } from "@/components/ui/Chip";
import { PlusIcon } from "@/components/ui/icons";
import { NewQuoteLink, TopNav } from "./TopNav";

function initials(nameOrEmail: string) {
  const base = nameOrEmail.split("@")[0].trim();
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : base.slice(0, 2);
  return letters.toUpperCase();
}

export function TopBar({
  user,
}: {
  user: { name?: string; email: string } | null;
}) {
  return (
    // a floating pill, like the landing page: the page scrolls underneath it
    <header className="page-x pointer-events-none sticky top-3 z-20 pt-3">
      <div className="pointer-events-auto grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-full border border-line bg-card/80 py-2.5 pr-2.5 pl-6 shadow-[0_0.75rem_2rem_rgba(13,42,40,0.14)] backdrop-blur-xl md:pl-7">
        <Link href="/home" aria-label="BriefReady home" className="inline-flex items-center gap-2 font-display text-[1.625rem] font-bold tracking-[-0.04em]">
          <LogoMark />
          <span className="md:max-[899px]:hidden">
            Brief<span className="text-watermelon-text">Ready</span>
          </span>
        </Link>
        <div className="flex justify-center">
          <TopNav />
        </div>
        <div className="flex items-center gap-3">
          <NewQuoteLink />
          <Link
            href="/new"
            className="hidden min-h-11 items-center gap-2 rounded-full bg-watermelon px-3 text-[1rem] font-semibold whitespace-nowrap text-ink hover:brightness-110 md:inline-flex lg:px-5"
          >
            <PlusIcon width={20} height={20} className="hidden lg:block" />
            New project
          </Link>
          {!user ? <Chip status="unclear" label="Preview: sign-in not set up" /> : null}
          {user ? (
            <details className="group relative">
              <summary
                aria-label="Account menu"
                className="grid size-10 cursor-pointer list-none place-items-center rounded-full bg-ink text-sm font-semibold text-on-dark [&::-webkit-details-marker]:hidden"
              >
                {initials(user.name || user.email)}
              </summary>
              <div className="absolute right-0 mt-2 w-60 rounded-card border border-line bg-card p-3 shadow-md">
                <p className="truncate px-2 py-1 text-sm text-mute">{user.email}</p>
                <form action={signOut}>
                  <button
                    type="submit"
                    className="min-h-11 w-full rounded-btn px-2 text-left text-[0.9375rem] font-semibold hover:bg-ink/5"
                  >
                    Log out
                  </button>
                </form>
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </header>
  );
}

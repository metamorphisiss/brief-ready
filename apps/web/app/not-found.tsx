import { Wordmark } from "@/components/Wordmark";
import { ButtonLink } from "@/components/ui/Button";

export const metadata = { title: "Page not found · BriefReady" };

/** Any address that does not exist. Seen by freelancers and by their clients, so it assumes neither. */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="panel-cream w-full max-w-lg rounded-panel border border-line p-8 text-center md:p-12">
        <div className="flex justify-center"><Wordmark /></div>
        <h1 className="mt-8 font-display text-4xl font-bold tracking-[-0.04em]">Page not found</h1>
        <p className="mt-3 text-[1.0625rem] text-mute">There is nothing at this address. It may have been mistyped, or the page may have moved.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/home" variant="dark">Go to your projects</ButtonLink>
          <ButtonLink href="/" variant="outline">Start page</ButtonLink>
        </div>
      </div>
    </main>
  );
}

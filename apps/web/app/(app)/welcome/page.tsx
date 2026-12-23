import { finishSetup } from "@/app/(auth)/actions";
import { AiSettings } from "@/components/settings/AiSettings";
import { QuoteSettingsCard } from "@/components/settings/QuoteSettingsCard";
import { Button } from "@/components/ui/Button";

export const metadata = { title: "Set up · BriefReady" };

/** Shown once after signing up. Everything here saves as you type and can be changed in Settings. */
export default function WelcomePage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="pt-3">
        <h1 className="font-display text-[clamp(2.5rem,4.6vw,5.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
          Set up
        </h1>
        <p className="mt-2 text-[1.125rem] text-mute">What you charge, and how the AI check runs. You can change both later in Settings.</p>
      </div>
      <QuoteSettingsCard />
      <AiSettings />
      <form action={finishSetup}>
        <Button type="submit" variant="primary" size="lg">Start using BriefReady</Button>
      </form>
    </div>
  );
}

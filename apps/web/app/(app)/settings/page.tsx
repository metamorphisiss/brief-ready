import { AiSettings } from "@/components/settings/AiSettings";
import { DataCard } from "@/components/settings/DataCard";
import { InsightsCard } from "@/components/settings/InsightsCard";
import { QuoteSettingsCard } from "@/components/settings/QuoteSettingsCard";
import { MonoLabel } from "@/components/ui/Card";

export const metadata = { title: "Settings · BriefReady" };

export default function SettingsPage() {
  return (
    <div className="w-full">
      <MonoLabel tone="cantaloupe">Settings</MonoLabel>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.04em] md:text-5xl">Settings</h1>
      <div className="mt-6 flex flex-col gap-6">
        <AiSettings />
        <QuoteSettingsCard />
        <InsightsCard />
        <DataCard />
      </div>
    </div>
  );
}

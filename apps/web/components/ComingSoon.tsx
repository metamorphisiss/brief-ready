import { Card, MonoLabel } from "@/components/ui/Card";

/** Placeholder for pages that belong to a later build phase. */
export function ComingSoon({ title, phase, children }: { title: string; phase: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl py-10">
      <MonoLabel>{phase}</MonoLabel>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-[-0.04em] md:text-5xl">{title}</h1>
      <Card className="mt-6 text-mute">{children ?? "This page is built in a later phase."}</Card>
    </div>
  );
}

import { Button } from "@/components/ui/Button";
import { Card, DarkPanel, MonoLabel } from "@/components/ui/Card";
import { Chip, type ChipStatus } from "@/components/ui/Chip";
import { Field } from "@/components/ui/Field";
import { Tooltip } from "@/components/ui/Tooltip";
import { Demo } from "./Demo";

export const metadata = { title: "Style guide · BriefReady" };

const swatches = [
  ["Mint", "bg-lavender", "#8FE3B7"],
  ["Yellow", "bg-lemon", "#F3C94B"],
  ["Salmon", "bg-cantaloupe", "#FFA98B"],
  ["Orange", "bg-watermelon", "#FF5C2E"],
  ["Ink", "bg-ink text-on-dark", "#0D2A28"],
  ["Paper", "bg-paper border border-line", "#F3EEDD"],
] as const;

const statuses: ChipStatus[] = ["confirmed", "unclear", "missing", "ruled_out", "new", "changed", "conflict", "removed"];

export default function StyleGuide() {
  return (
    <div className="flex flex-col gap-10 pb-10">
      <header>
        <MonoLabel>Phase 0 · primitives</MonoLabel>
        <h1 className="mt-2 font-display text-5xl font-bold tracking-[-0.04em]">Style guide</h1>
        <p className="mt-2 max-w-xl text-mute">
          Every primitive in the palette. Dev reference only; it is not linked from the app.
        </p>
      </header>

      <section aria-labelledby="sg-colour" className="flex flex-col gap-3">
        <MonoLabel>Palette</MonoLabel>
        <h2 id="sg-colour" className="sr-only">Palette</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {swatches.map(([name, cls, hex]) => (
            <div key={name} className={`rounded-card p-4 ${cls}`}>
              <div className="h-12" />
              <div className="font-semibold">{name}</div>
              <div className="font-mono text-xs opacity-80">{hex}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <MonoLabel>Type</MonoLabel>
        <p className="font-display text-7xl font-extrabold tracking-[-0.045em]">
          Brief<span className="text-watermelon">Ready</span>
        </p>
        <p className="font-display text-3xl font-bold tracking-tight">Bricolage Grotesque for headlines and numbers</p>
        <p className="text-[1.0625rem]">Geist for all interface text. Quote text sits at 19px with generous leading.</p>
        <p className="mono-label">Geist Mono for small labels · Original message · 3 Jan</p>
      </section>

      <section className="flex flex-col gap-3">
        <MonoLabel>Status chips (colour, icon and label together)</MonoLabel>
        <div className="flex flex-wrap gap-3">
          {statuses.map((s) => (
            <Chip key={s} status={s} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <MonoLabel>Buttons</MonoLabel>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="lg">Start a project</Button>
          <Button variant="dark">Copy</Button>
          <Button variant="outline">See how it works</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="primary" disabled>Disabled</Button>
        </div>
        <DarkPanel className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Copy</Button>
          <Button variant="outline-dark">Open</Button>
          <span className="mono-label text-on-dark-mute">on ink</span>
        </DarkPanel>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <MonoLabel>Deadline</MonoLabel>
          <div className="mt-2 font-display text-4xl font-bold tracking-[-0.045em]">15 Jan</div>
          <div className="mt-3 flex items-center gap-3">
            <Chip status="confirmed" />
            <span className="text-sm text-mute">v2 · was &quot;ASAP&quot;</span>
          </div>
        </Card>
        <DarkPanel>
          <MonoLabel className="text-watermelon">Ask about</MonoLabel>
          <p className="mt-3 rounded-btn bg-on-dark/10 p-4 leading-relaxed">
            Hi Rohan! Quick one on payment:
            <br />1. Budget range for the site?
            <br />2. Okay with 50% upfront, rest on delivery?
          </p>
        </DarkPanel>
      </section>

      <section className="flex max-w-md flex-col gap-4">
        <MonoLabel>Form field and tooltip</MonoLabel>
        <Field label="Email" name="sg-email" type="email" placeholder="you@studio.com" hint="We never email your clients." />
        <Field label="Password" name="sg-pass" type="password" error="Use at least 8 characters." />
        <div>
          <Tooltip id="sg-tip" tip="Vague word: no date. Ask: live by when?">
            <button type="button" className="rounded-chip bg-lemon px-2.5 py-1 font-semibold">ASAP</button>
          </Tooltip>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <MonoLabel>Tabs, dialog, toast</MonoLabel>
        <Demo />
      </section>
    </div>
  );
}

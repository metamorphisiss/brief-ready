"use client";

import { RoomField } from "@/components/negotiate/RoomField";
import { Button } from "@/components/ui/Button";
import { Card, MonoLabel } from "@/components/ui/Card";
import { DEFAULT_QUOTE_SETTINGS, type QuoteSettings } from "@/lib/engine";
import { isUpiId } from "@/lib/paymentReminder";
import { setPrefs, usePrefs } from "@/lib/prefs";

const FIELDS: { key: keyof QuoteSettings; label: string; hint: string; step?: number; max?: number; /** Saved as a share (0.25), shown as a percentage (25). */ percent?: boolean }[] = [
  { key: "pageRate", label: "Price per page (₹)", hint: "Each page the client named." },
  { key: "hourlyRate", label: "Hourly rate (₹)", hint: "Times the hours for each confirmed feature." },
  { key: "revisionFee", label: "Extra revision round (₹)", hint: "For each round beyond the included ones." },
  { key: "includedRevisions", label: "Revision rounds included", hint: "Free rounds in every quote." },
  { key: "rushFactor", label: "Rush fee (%)", hint: "Added when the deadline is close.", step: 5, percent: true },
  { key: "rushThresholdDays", label: "Rush if fewer than (days)", hint: "Days from today to the deadline." },
  { key: "taxPct", label: "Tax (%)", hint: "Added on top. Leave at 0 if you do not charge it." },
  { key: "depositPct", label: "Deposit (%)", hint: "Paid up front. The rest is due on delivery.", max: 100 },
];

/** The numbers behind every quote. Starting values are placeholders, not advice on what to charge. */
export function QuoteSettingsCard() {
  const { quote, upiId, room } = usePrefs();
  const badUpi = upiId.trim() !== "" && !isUpiId(upiId);
  return (
    <Card tone="cantaloupe" className="flex flex-col gap-4">
      <MonoLabel tone="cantaloupe">Quote defaults</MonoLabel>
      <p className="text-[0.9375rem]">These start as placeholder numbers. Set your own rates. Every quote shows its working, so the client can see where a price comes from.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1 text-[0.9375rem] font-semibold">
            {f.label}
            <input
              type="number"
              min={0}
              max={f.max}
              step={f.step ?? 1}
              value={f.percent ? Number((quote[f.key] * 100).toFixed(2)) : quote[f.key]}
              onChange={(e) => {
                const raw = Math.max(0, Number(e.target.value) || 0);
                const val = f.max !== undefined ? Math.min(f.max, raw) : raw;
                setPrefs({ quote: { ...quote, [f.key]: f.percent ? val / 100 : val } });
              }}
              className="min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem] font-normal"
            />
            <span className="text-[0.875rem] font-normal text-mute">{f.hint}</span>
          </label>
        ))}
      </div>
      <RoomField room={room} onChange={(r) => setPrefs({ room: r })} hint="The most you would take off a quote. Never shown to a client or sent to an AI. Leave it blank and the app asks before it suggests a discount." />
      <label className="flex max-w-sm flex-col gap-1 text-[0.9375rem] font-semibold">
        Your UPI ID
        <input
          value={upiId}
          onChange={(e) => setPrefs({ upiId: e.target.value })}
          placeholder="name@bank"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={badUpi || undefined}
          className="min-h-11 rounded-btn border border-ink/25 bg-card px-3 text-[1rem] font-normal"
        />
        <span className={badUpi ? "text-[0.875rem] font-normal text-watermelon-text" : "text-[0.875rem] font-normal text-mute"}>
          {badUpi ? "This does not look like a UPI ID, so reminders leave it out. It should be like name@bank." : "Added to payment reminders. Kept in this browser, unless you tick it on a handover pack."}
        </span>
      </label>
      <Button variant="outline" size="sm" className="self-start" onClick={() => setPrefs({ quote: DEFAULT_QUOTE_SETTINGS })}>Reset to the starting numbers</Button>
    </Card>
  );
}

import type { ReactNode } from "react";
import { Card, MonoLabel, type Tone } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import type { Pack } from "@/lib/handover/pack";
import { inr } from "@/lib/money";

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Tile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={cn("rounded-panel p-5 break-inside-avoid", tone)}>
      <p className="mono-label !text-ink">{label}</p>
      <p className="mt-2 font-display text-[2rem] leading-none font-extrabold tracking-[-0.04em]">{value}</p>
    </div>
  );
}

function Part({ title, tone, children }: { title: string; tone: Tone; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <Card className="flex flex-col gap-4">
        <h2><MonoLabel tone={tone}>{title}</MonoLabel></h2>
        {children}
      </Card>
    </section>
  );
}

function Rows({ rows }: { rows: { label: string; text: ReactNode }[] }) {
  return (
    <dl className="flex flex-col">
      {rows.map((r, i) => (
        <div key={`${r.label}-${i}`} className="grid gap-x-4 gap-y-1 border-b border-line py-2.5 break-inside-avoid first:pt-0 last:border-b-0 last:pb-0 @lg:grid-cols-[11rem_minmax(0,1fr)]">
          <dt className="text-[0.9375rem] leading-snug font-semibold text-mute">{r.label}</dt>
          <dd className="min-w-0 text-[1rem] leading-snug break-words whitespace-pre-line">{r.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The client's handover page. The same component is the preview in the project and the page behind the link. */
export function PackView({ pack, preview }: { pack: Pack; preview?: boolean }) {
  const { agreed, files, hosting, payments } = pack;
  const from = [pack.fromName && `From ${pack.fromName}`, pack.clientName && `for ${pack.clientName}`].filter(Boolean).join(" ");
  const Title = preview ? "h3" : "h1";
  const tiles = [
    ...(agreed?.price !== undefined ? [{ label: "Agreed price", value: inr(agreed.price), tone: "bg-lavender" }] : []),
    ...(payments?.rows.length
      ? [
          { label: "Paid", value: inr(payments.paid), tone: "bg-cantaloupe" },
          { label: "Left to pay", value: inr(payments.left), tone: payments.left > 0 ? "bg-watermelon" : "bg-lavender" },
        ]
      : []),
  ];

  return (
    <div className="@container flex flex-col gap-5">
      <header>
        <p className="mono-label">Handover pack · {day(pack.preparedOn)}</p>
        <Title className="mt-2 font-display text-[clamp(2rem,8cqw,3.25rem)] leading-[1] font-extrabold tracking-[-0.045em] break-words">{pack.projectName}</Title>
        {from ? <p className="mt-2 text-[1.0625rem] text-mute">{from[0].toUpperCase() + from.slice(1)}</p> : null}
        {pack.note ? <p className="mt-3 text-[1.0625rem] break-words whitespace-pre-line">{pack.note}</p> : null}
      </header>

      {tiles.length ? <div className="grid gap-3 @md:auto-cols-fr @md:grid-flow-col">{tiles.map((t) => <Tile key={t.label} {...t} />)}</div> : null}

      {files?.length ? (
        <Part title="Files" tone="lavender">
          <ul className="flex flex-col gap-2">
            {files.map((f, i) => (
              <li key={`${f.url}-${i}`} className="break-inside-avoid">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 rounded-btn border border-line bg-white/60 px-4 py-2 hover:border-ink">
                  <span className="min-w-0 text-[1rem] font-semibold break-words">{f.name}</span>
                  <span className="text-[0.875rem] text-mute print:hidden">{new URL(f.url).hostname.replace(/^www\./, "")}</span>
                  <span className="hidden text-[0.8125rem] break-all print:inline">{f.url}</span>
                </a>
              </li>
            ))}
          </ul>
        </Part>
      ) : null}

      {hosting && (hosting.rows.length || hosting.renewals.length || hosting.logins.length) ? (
        <Part title="Hosting and domain" tone="lemon">
          <Rows
            rows={[
              ...hosting.rows.map((r) => ({ label: r.title, text: r.text })),
              ...hosting.renewals.map((r) => ({ label: r.label, text: <b>{day(r.date)}</b> })),
            ]}
          />
          {hosting.logins.length ? (
            <div className="rounded-btn border border-line bg-white/60 p-4">
              <h3 className="text-[1rem] font-bold">Where your logins are</h3>
              <ul className="mt-2 flex flex-col gap-1.5 text-[1rem]">
                {hosting.logins.map((l, i) => (
                  <li key={i} className="break-words"><b>{l.what}:</b> {l.how}{l.on ? `, ${day(l.on)}` : ""}</li>
                ))}
              </ul>
              <p className="mt-3 text-[0.875rem] text-mute">For your safety, passwords are never shown on this page.</p>
            </div>
          ) : null}
        </Part>
      ) : null}

      {payments ? (
        <Part title="Payments" tone="watermelon">
          {payments.rows.length ? (
            <ul className="flex flex-col">
              {payments.rows.map((r, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-2.5 break-inside-avoid first:pt-0 last:border-b-0 last:pb-0">
                  <span className="min-w-0 text-[1rem] break-words"><b>{r.label}</b> · {inr(r.amount)}</span>
                  <Chip status={r.paid ? "confirmed" : "unclear"} label={r.paid ? `Paid${r.date ? ` ${day(r.date)}` : ""}` : r.date ? `Due ${day(r.date)}` : "Still to pay"} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[1rem]">No payment plan was recorded for this project.</p>
          )}
          {payments.upiId ? <p className="rounded-btn bg-lemon p-3 text-[1rem] break-words">Pay {inr(payments.left)} by UPI to <b>{payments.upiId}</b></p> : null}
        </Part>
      ) : null}

      {agreed && (agreed.lines.length || agreed.acceptedOn) ? (
        <Part title="What was agreed" tone="cantaloupe">
          <Rows
            rows={[
              ...(agreed.price !== undefined && agreed.acceptedOn ? [{ label: "Quote accepted", text: `${inr(agreed.price)} on ${day(agreed.acceptedOn)}` }] : []),
              ...agreed.lines,
            ]}
          />
        </Part>
      ) : null}
    </div>
  );
}

import type { Quote, QuoteSettings } from "@/lib/engine";
import { inr } from "@/lib/money";

/** The priced lines with their working, and what is left out until the client confirms it. */
export function QuoteLines({ q, rounds, settings }: { q: Quote; rounds: number; settings: QuoteSettings }) {
  return (
    <>
      <table className="w-full text-left text-[1rem]">
        <caption className="sr-only">Quote lines with their working</caption>
        <thead>
          <tr className="mono-label"><th className="py-2 font-medium">Item</th><th className="py-2 font-medium">Working</th><th className="py-2 text-right font-medium">Amount</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {q.lines.length === 0 ? (
            <tr><td colSpan={3} className="py-3 text-mute">Nothing the client confirmed can be priced yet.</td></tr>
          ) : (
            q.lines.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 pr-3">{l.label}</td>
                <td className="py-2.5 pr-3 text-mute">{l.working}</td>
                <td className="py-2.5 text-right font-semibold">{inr(l.amount)}</td>
              </tr>
            ))
          )}
          {q.rush ? <tr><td className="py-2.5">Rush (tight deadline)</td><td className="py-2.5 text-mute">{Math.round(settings.rushFactor * 100)}% on top</td><td className="py-2.5 text-right font-semibold">{inr(q.rush)}</td></tr> : null}
          {q.extras ? <tr><td className="py-2.5">Extra revision rounds</td><td className="py-2.5 text-mute">{rounds - settings.includedRevisions} × {settings.revisionFee}</td><td className="py-2.5 text-right font-semibold">{inr(q.extras)}</td></tr> : null}
          {q.discount ? <tr><td className="py-2.5">Discount</td><td className="py-2.5 text-mute">Agreed with the client</td><td className="py-2.5 text-right font-semibold">-{inr(q.discount)}</td></tr> : null}
          {q.tax ? <tr><td className="py-2.5">Tax</td><td className="py-2.5 text-mute">{settings.taxPct}%</td><td className="py-2.5 text-right font-semibold">{inr(q.tax)}</td></tr> : null}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-ink"><th scope="row" colSpan={2} className="py-3 text-[1.125rem]">Total</th><td className="py-3 text-right font-display text-[1.5rem] font-bold">{inr(q.total)}</td></tr>
        </tfoot>
      </table>

      {q.notIncluded.length ? (
        <div className="rounded-btn border border-dashed border-ink/40 p-4">
          <p className="mono-label">Not included until confirmed</p>
          <ul className="mt-2 flex flex-col gap-1 text-[0.9375rem]">
            {q.notIncluded.map((x) => <li key={x.id}><b>{x.label}</b> <span className="text-mute">· {x.why}</span></li>)}
          </ul>
        </div>
      ) : null}
    </>
  );
}

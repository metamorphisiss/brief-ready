"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { clean, type Role, type SourceType } from "@/lib/engine";
import { SOURCE_LABEL } from "@/lib/labels";
import { cn } from "@/lib/cn";
import { rolesFromPick, speakersToAsk } from "@/lib/whoIsWho";

export interface PreviewResult {
  text: string;
  sourceType: SourceType;
  restore: number[];
  roles: Record<string, Role>;
}

interface Props {
  open: boolean;
  text: string;
  sourceType: SourceType;
  knownRoles: Record<string, Role>;
  onCancel: () => void;
  onConfirm: (r: PreviewResult) => void;
  confirmLabel?: string;
}

/** A new text starts a fresh preview: picks and ticks made for the last paste do not carry over. */
export function PreviewSheet(props: Props) {
  return <Sheet key={props.text} {...props} />;
}

/**
 * The trust moment: what will be kept, what was dropped (and why), and "which one is you?".
 * Nothing is analysed until the user presses the button.
 */
function Sheet({
  open,
  text,
  sourceType,
  knownRoles,
  onCancel,
  onConfirm,
  confirmLabel = "Analyse",
}: Props) {
  const [restore, setRestore] = useState<number[]>([]);
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [showDropped, setShowDropped] = useState(false);

  const merged = { ...knownRoles, ...roles };
  const result = useMemo(
    () => clean(text, { sourceType, roles: merged, restore }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [text, sourceType, restore, roles, knownRoles],
  );
  // dropped lines are listed from the un-restored run so ticking one does not make it vanish from the list
  const all = useMemo(() => clean(text, { sourceType, roles: merged }), [text, sourceType, roles, knownRoles]); // eslint-disable-line react-hooks/exhaustive-deps
  const asking = useMemo(() => speakersToAsk(text, sourceType, knownRoles), [text, sourceType, knownRoles]);

  const toggle = (start: number) =>
    setRestore((r) => (r.includes(start) ? r.filter((x) => x !== start) : [...r, start]));

  return (
    <Dialog open={open} onClose={onCancel} title="Here is what will be read" wide>
      <p className="text-mute">
        {SOURCE_LABEL[result.sourceType]} · keeping <b className="text-ink">{result.messages.length}</b>{" "}
        {result.messages.length === 1 ? "message" : "messages"}, leaving out{" "}
        <b className="text-ink">{all.dropped.length - restore.length}</b>{" "}
        {all.dropped.length - restore.length === 1 ? "line" : "lines"} of noise. Your original is never changed.
      </p>

      {asking.length ? (
        <fieldset className="mt-5 rounded-card border border-line bg-white/50 p-4">
          <legend className="px-1 font-semibold">Which one is you?</legend>
          <p className="mb-3 text-[0.9375rem] text-mute">Your own words never count as the client&apos;s answers.</p>
          <ul className="flex flex-col gap-2">
            {asking.map((s) => {
              const role = merged[s] ?? "client";
              return (
                <li key={s} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{s}</span>
                  <span role="radiogroup" aria-label={`Role of ${s}`} className="inline-flex overflow-hidden rounded-btn border border-ink/25">
                    {(["client", "me"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={role === r}
                        onClick={() => setRoles((x) => ({ ...x, [s]: r }))}
                        className={cn("min-h-11 px-4 text-[0.9375rem] font-semibold", role === r ? "bg-ink text-on-dark" : "hover:bg-ink/5")}
                      >
                        {r === "client" ? "The client" : "Me"}
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ) : null}

      <h3 className="mono-label mt-6">Kept</h3>
      <ul className="mt-2 flex max-h-56 flex-col gap-1.5 overflow-auto rounded-card border border-line bg-white/60 p-3">
        {result.messages.length === 0 ? <li className="text-mute">Nothing to keep. Try a different source type.</li> : null}
        {result.messages.map((m) => (
          <li key={m.source.start} className="text-[0.9375rem] leading-snug">
            <span className="font-semibold">{m.speaker}</span>
            {m.timestamp ? <span className="mono-label ml-2">{m.timestamp.replace("T", " ")}</span> : null}
            <div className="whitespace-pre-wrap text-ink/90">{m.text}</div>
          </li>
        ))}
      </ul>

      {all.dropped.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => setShowDropped((s) => !s)}
            aria-expanded={showDropped}
            className="mt-4 min-h-11 rounded-btn px-1 font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          >
            {showDropped ? "Hide" : "Show"} everything I dropped ({all.dropped.length})
          </button>
          {showDropped ? (
            <ul className="mt-2 flex max-h-48 flex-col gap-1 overflow-auto rounded-card border border-dashed border-ink/25 p-3">
              {all.dropped.map((d) => (
                <li key={d.source.start}>
                  <label className="flex min-h-9 cursor-pointer items-start gap-3 text-[0.9375rem]">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-[var(--lavender-text)]"
                      checked={restore.includes(d.source.start)}
                      onChange={() => toggle(d.source.start)}
                    />
                    <span className="min-w-0">
                      <span className="mono-label mr-2">{d.reason}</span>
                      <span className="break-words text-mute">{d.text.length > 140 ? d.text.slice(0, 140) + "…" : d.text}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onCancel}>
          Back
        </Button>
        <Button
          variant="primary"
          disabled={result.messages.length === 0}
          onClick={() => onConfirm({ text, sourceType, restore, roles: rolesFromPick(asking, roles) })}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/** Native <dialog>: focus trap, Esc to close and backdrop come from the browser. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Roomier sheet for content such as the paste preview. */
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
      className={`m-auto ${wide ? "w-[min(94vw,48.75rem)]" : "w-[min(92vw,32.5rem)]"} rounded-panel border border-line bg-card p-0 text-ink backdrop:bg-ink/60`}
    >
      <div className="flex items-start justify-between gap-4 p-6 pb-2">
        <h2 id={titleId} className="font-display text-2xl font-bold tracking-tight">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-11 shrink-0 place-items-center rounded-btn hover:bg-ink/5"
        >
          <CloseIcon />
        </button>
      </div>
      <div className="max-h-[72dvh] overflow-auto p-6 pt-2">{children}</div>
    </dialog>
  );
}

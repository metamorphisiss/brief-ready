"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckIcon } from "./icons";

type ToastAction = { label: string; run: () => void };
type ToastItem = { id: number; message: string; action?: ToastAction };
type ToastApi = { toast: (message: string, action?: ToastAction) => void };

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

/** Slides up, stays 4 s (8 s with a button), pauses while hovered. Announced politely to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
  }, []);

  const arm = useCallback(
    (id: number, ms: number) => {
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), ms),
      );
    },
    [dismiss],
  );

  const toast = useCallback(
    (message: string, action?: ToastAction) => {
      const id = nextId.current++;
      setItems((list) => [...list, { id, message, action }]);
      arm(id, action ? 8000 : 4000);
    },
    [arm],
  );

  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-8"
      >
        {items.map((t) => (
          <div
            key={t.id}
            onMouseEnter={() => {
              const timer = timers.current.get(t.id);
              if (timer) clearTimeout(timer);
            }}
            onMouseLeave={() => arm(t.id, t.action ? 8000 : 4000)}
            className="pointer-events-auto flex items-center gap-2.5 rounded-btn bg-ink px-4 py-3 text-[0.9375rem] font-medium text-on-dark shadow-lg animate-[toast-in_240ms_cubic-bezier(.2,.8,.2,1)]"
          >
            <span className="grid size-5 place-items-center rounded-full bg-lavender text-ink [&>svg]:size-3">
              <CheckIcon />
            </span>
            {t.message}
            {t.action ? (
              <button type="button" onClick={() => { t.action!.run(); dismiss(t.id); }} className="-my-2 min-h-11 px-2 font-bold underline underline-offset-4">
                {t.action.label}
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <style>{`@keyframes toast-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}`}</style>
    </ToastContext.Provider>
  );
}

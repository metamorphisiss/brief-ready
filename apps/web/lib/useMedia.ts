"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Does a media query match right now? False on the server and on the first render, so the page always hydrates cleanly. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

/**
 * True when the visitor asked for less motion. Motion's own useReducedMotion is already true on the first render, so
 * React kept the server's hidden starting styles and the landing page stayed blank.
 * A component whose pieces start hidden must be remounted when this changes: give it `key={String(calm)}`.
 */
export const useCalm = () => useMedia("(prefers-reduced-motion: reduce)");

/** Narrower than Tailwind's `md`, where the bottom menu shows. Phones get small, still cards. */
export const usePhone = () => useMedia("(max-width: 47.99rem)");

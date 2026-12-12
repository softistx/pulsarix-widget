import { useCallback, useEffect, useRef, useState } from "react";
import type { Handler } from "../api";

/** How long a typing frame holds when the API's own deadline is later (the API sends one every ~3 s). */
export const TYPING_HOLD_MS = 3_000;

/** Milliseconds a typing frame stays shown: until its deadline, at most `TYPING_HOLD_MS`. */
export function typingDelay(expiresAt: number, now: number): number {
  return Math.max(0, Math.min(expiresAt - now, TYPING_HOLD_MS));
}

/**
 * Who is writing to the thread. `show` takes a typing frame and hides the typist at its
 * `expiresAt` or 3 s after the last frame, whichever comes first; `hide` clears it at once
 * (the message arrived).
 */
export function useTyping(now: () => number = Date.now) {
  const [typist, setTypist] = useState<Handler | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clock = useRef(now);
  clock.current = now;

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setTypist(null);
  }, []);

  const show = useCallback(
    (next: Handler, expiresAt: number) => {
      if (timer.current) clearTimeout(timer.current);
      const delay = typingDelay(expiresAt, clock.current());
      if (delay <= 0) return hide();
      setTypist(next);
      timer.current = setTimeout(hide, delay);
    },
    [hide],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { typist, show, hide };
}

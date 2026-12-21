// Small hooks for client forms. Import only from client components.
import { useEffect, useRef, useState, type FocusEvent } from 'react';

/**
 * Counts a server action's answers (each new state object is one). Use it as the `key` of a select
 * whose value the component tracks: React resets a form after its action runs, which leaves a
 * controlled select showing one choice and submitting another, so such selects are uncontrolled
 * (`defaultValue` from the tracked value) and remount after every answer instead.
 */
export function useAnswerCount(state: object): number {
  const [seen, setSeen] = useState(state);
  const [count, setCount] = useState(0);
  // React's "adjust state while rendering" pattern, not an effect, so there's no stale frame.
  if (state !== seen) {
    setSeen(state);
    setCount(count + 1);
  }
  return count;
}

/**
 * For a row that a successful action removes (a renewed or archived document, a removed member):
 * if focus was inside it when it went, the browser drops focus to the page body, and keyboard and
 * screen-reader users lose their place. This sends it to `targetId` instead, normally the panel's
 * heading (rendered with `tabIndex={-1}`). Spread the returned handlers on the row's root.
 */
export function useReturnFocusOnRemoval(targetId: string) {
  const inside = useRef(false);
  useEffect(
    () => () => {
      if (!inside.current) return;
      // After the commit that removed the row, once the browser has moved focus.
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (active && active !== document.body) return;
        document.getElementById(targetId)?.focus();
      });
    },
    [targetId],
  );
  return {
    onFocusCapture: () => {
      inside.current = true;
    },
    onBlurCapture: (e: FocusEvent<HTMLElement>) => {
      // Only a move to somewhere else on the page counts as leaving; a removed node may fire blur
      // with no related target, and that is exactly the case to catch.
      const next = e.relatedTarget as Node | null;
      if (next && !e.currentTarget.contains(next)) inside.current = false;
    },
  };
}

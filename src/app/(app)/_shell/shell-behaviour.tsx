'use client';
// The only script the top bar's disclosures need (blueprint §10.2). They are native <details>, so
// they open and close without JavaScript; this adds three things on top:
// - Escape closes the open panel and returns focus to its summary;
// - a click outside closes it, and so does keyboard focus moving out of it;
// - navigating closes it (including a click on a link to the page already shown).
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const SELECTOR = 'details[data-shell-menu]';

function openMenus(): HTMLDetailsElement[] {
  return [...document.querySelectorAll<HTMLDetailsElement>(`${SELECTOR}[open]`)];
}

export function ShellBehaviour() {
  const pathname = usePathname();

  useEffect(() => {
    for (const d of openMenus()) d.open = false;
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const open = openMenus();
      const target = open.find((d) => d.contains(document.activeElement)) ?? open[0];
      if (!target) return;
      for (const d of open) d.open = false;
      target.querySelector('summary')?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const node = e.target instanceof Node ? e.target : null;
      for (const d of openMenus()) if (!node || !d.contains(node)) d.open = false;
    };
    // Keyboard focus leaving an open panel closes it, so it never covers what has focus next. A
    // null relatedTarget (a click on something unfocusable, or the window losing focus) is left to
    // the click-outside handler.
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
      if (!next || !(e.target instanceof Node)) return;
      for (const d of openMenus()) if (d.contains(e.target) && !d.contains(next)) d.open = false;
    };
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
      const menu = link?.closest<HTMLDetailsElement>(SELECTOR);
      if (menu) menu.open = false;
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('click', onClick);
    };
  }, []);

  return null;
}

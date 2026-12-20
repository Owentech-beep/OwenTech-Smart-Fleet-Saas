'use client';
// Below 1024 px (blueprint §10.4): a "Menu" button that opens a full-height sheet from the left, as
// a native modal <dialog>. The browser gives the focus trap, Escape, and focus returned to the
// button on close; this adds closing on a scrim tap and on navigation. The sheet's contents are
// rendered on the server and passed in as children.
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '@/app/_components/icons';

export function MenuSheet({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  // The sheet is hidden from 1024 px; a modal left open there would leave the page inert.
  useEffect(() => {
    const wide = window.matchMedia('(width >= 64rem)');
    const onChange = () => {
      if (wide.matches) dialog.current?.close();
    };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          // Start on Close, not on the scrolling container (which browsers may make focusable).
          closeButton.current?.focus();
        }}
        className="text-on-shell font-data text-nav hover:bg-shell-raised focus-visible:outline-shell-focus -ml-2 flex h-11 shrink-0 items-center gap-2 rounded-xs px-2 transition-[color,background-color,border-color] focus-visible:outline-2 focus-visible:-outline-offset-2 lg:hidden"
      >
        <Icon name="menu" />
        Menu
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="menu-sheet-title"
        onClick={(e) => {
          // A click on the dialog element itself is a click on the scrim: the sheet's content fills it.
          if (e.target === e.currentTarget) e.currentTarget.close();
          else if (e.target instanceof Element && e.target.closest('a[href]')) e.currentTarget.close();
        }}
        className="border-rule bg-raised text-ink shadow-overlay backdrop:bg-scrim fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-dvh w-full max-w-80 -translate-x-full rounded-r-sm border-r p-0 transition-[translate,overlay,display] duration-200 ease-out transition-discrete not-open:duration-150 open:translate-x-0 starting:open:-translate-x-full motion-reduce:transition-none lg:hidden"
      >
        <div className="flex h-full flex-col overflow-y-auto">
          <div className="border-rule flex h-14 shrink-0 items-center justify-between border-b px-4">
            <h2 id="menu-sheet-title" className="text-subheading">
              Menu
            </h2>
            <button
              ref={closeButton}
              type="button"
              aria-label="Close menu"
              onClick={() => dialog.current?.close()}
              className="text-ink hover:bg-hover focus-visible:outline-focus -mr-2 flex size-11 items-center justify-center rounded-xs transition-[color,background-color,border-color] focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              <Icon name="close" />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}

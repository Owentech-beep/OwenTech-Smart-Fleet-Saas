'use client';
// Below 1024 px (blueprint §10.4): a "Menu" button that opens a full-height sheet from the left, as
// a native modal <dialog>. The browser gives the focus trap, Escape, and focus returned to the
// button on close; this adds closing on a scrim tap and on navigation. The sheet's contents are
// rendered on the server and passed in as children.
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '@/app/_components/icons';
import { iconButtonClass } from '@/app/_components/styles';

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
        className="text-ink text-ui hover:bg-band focus-visible:outline-focus -ml-2 flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3 transition-[background-color] outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 lg:hidden"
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
        // Level 3 (§6.3); in from the left over 240 ms on the drawer curve, out in 180 ms (§11).
        className="border-card-edge bg-raised text-ink shadow-dialog backdrop:bg-scrim max-w-sheet ease-drawer fixed inset-y-0 right-auto left-0 m-0 h-dvh max-h-dvh w-full -translate-x-full rounded-r-card border-r p-0 transition-[translate,overlay,display] duration-240 transition-discrete not-open:duration-180 open:translate-x-0 starting:open:-translate-x-full motion-reduce:transition-none lg:hidden"
      >
        <div className="flex h-full flex-col overflow-y-auto">
          <div className="border-rule flex h-14 shrink-0 items-center justify-between border-b px-4">
            <h2 id="menu-sheet-title" className="text-card-title">
              Menu
            </h2>
            <button
              ref={closeButton}
              type="button"
              aria-label="Close menu"
              onClick={() => dialog.current?.close()}
              className={`${iconButtonClass} -mr-1.5`}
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

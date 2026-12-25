'use client';
// The inline disclosure (blueprint §9.7). A client component only so that it owns its open state.
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from './icons';
import { focusRing } from './styles';

/**
 * A full-width row between rules with a chevron and a title; the form opens in place under
 * it. Use it for edit, archive, change availability, record a reading and other occasional actions
 * inside a panel. Adjacent disclosures share one rule. `muted` is for history and other secondary
 * content.
 *
 * `open` sets only how it starts. After that the user decides: a save that re-renders the page
 * (say, the first odometer reading, which starts it open) doesn't close it under them and take
 * their focus and the "Saved" message with it.
 *
 * `id` makes it a target: a link to `#id` on the page (`JumpLink`) scrolls here and opens it, each time.
 */
export function Disclosure({
  id,
  title,
  children,
  open = false,
  muted = false,
}: {
  id?: string;
  title: ReactNode;
  children: ReactNode;
  open?: boolean;
  muted?: boolean;
}) {
  const [isOpen, setOpen] = useState(open);
  useEffect(() => {
    if (!id) return;
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest(`a[href="#${id}"]`)) {
        setOpen(true);
        // After the browser has scrolled here: the keyboard continues from the opened row.
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>(`#${id} > summary`)?.focus({ preventScroll: true }),
        );
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [id]);
  return (
    <details
      id={id}
      open={isOpen}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="group/disclosure border-rule scroll-mt-24 border-y [&+&]:-mt-px"
    >
      <summary
        className={[
          'text-ui -mx-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-inner px-2 py-2',
          'hover:bg-hover pointer-fine:min-h-9 [&::-webkit-details-marker]:hidden',
          muted ? 'text-muted' : 'text-ink',
          focusRing,
        ].join(' ')}
      >
        <Icon
          name="chevron-right"
          className="size-4 shrink-0 transition-transform group-open/disclosure:rotate-90 motion-reduce:transition-none"
        />
        {title}
      </summary>
      <div className="flex flex-col gap-4 pt-2 pb-4">{children}</div>
    </details>
  );
}

'use client';
// The shell's grid and the rail's open state (blueprint §10.2, §10.4).
// - From 1024 px: the top strip across the top, the icon rail on the left, the work area beside it.
// - The rail is pinned open from 1600 px unless the viewer closed it there; the choice is kept in
//   a cookie the server layout reads, so the first paint is already right.
// - Below 1600 px "Show labels" opens the rail over the work area; Escape, a click outside and
//   navigation close it.
// It also hands the viewer's navigation (filtered on the server) to the section row in the page
// header (section-nav.tsx).
import { usePathname } from 'next/navigation';
import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';
import { SectionNavProvider } from '@/app/_components/section-nav';
import { RAIL_COOKIE, type NavGroupView } from './nav';

const WIDE = '(width >= 100rem)';

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

interface RailState {
  /** Labels are showing: pinned open from 1600 px, or open as an overlay below. */
  expanded: boolean;
  /** Open over the work area (below 1600 px). */
  overlay: boolean;
  toggle: () => void;
  closeOverlay: () => void;
}

const RailContext = createContext<RailState>({
  expanded: false,
  overlay: false,
  toggle: () => {},
  closeOverlay: () => {},
});

export const useRail = () => useContext(RailContext);

export function ShellFrame({
  pinned: initialPinned,
  groups,
  children,
}: {
  /** From the rail cookie: false only if the viewer closed the rail from 1600 px. */
  pinned: boolean;
  groups: NavGroupView[];
  children: ReactNode;
}) {
  const [pinned, setPinned] = useState(initialPinned);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
  // Navigating closes the overlay (state derived during render, not in an effect).
  const pathname = usePathname();
  const [shownPath, setShownPath] = useState(pathname);
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setOverlayOpen(false);
  }

  const overlay = overlayOpen && !wide;
  const state: RailState = {
    expanded: overlay || (wide && pinned),
    overlay,
    toggle: () => {
      if (window.matchMedia(WIDE).matches) {
        const next = !pinned;
        setPinned(next);
        document.cookie = `${RAIL_COOKIE}=${next ? 'open' : 'closed'}; path=/; max-age=31536000; samesite=lax`;
      } else {
        setOverlayOpen((open) => !open);
      }
    },
    closeOverlay: () => setOverlayOpen(false),
  };

  return (
    <RailContext value={state}>
      <SectionNavProvider groups={groups}>
        <div
          data-rail={pinned ? 'open' : 'closed'}
          data-overlay={overlay ? '' : undefined}
          className="min-h-dvh lg:grid lg:grid-cols-[calc(var(--container-rail)+1rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] 3xl:data-[rail=open]:grid-cols-[calc(var(--container-rail-open)+1rem)_minmax(0,1fr)]"
        >
          {children}
        </div>
      </SectionNavProvider>
    </RailContext>
  );
}

// The segmented control (blueprint §9.13) and the icon button (§9.1). Server-safe: no hooks.
import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { iconButtonClass, segmentItemClass, segmentTrackClass } from './styles';

export interface SegmentLink {
  href: string;
  label: string;
  current: boolean;
}

/**
 * Navigation drawn as a pill row (§9.13): links, not ARIA tabs, so each item is a page load and the
 * thumb never slides. When it doesn't fit it scrolls sideways behind an edge fade that shows only
 * while there is more to the right; it never wraps.
 */
export function SegmentedNav({
  label,
  items,
  className = '',
}: {
  /** The navigation's accessible name, e.g. "Fleet sections". */
  label: string;
  items: SegmentLink[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={`scroll-x-frame relative min-w-0 ${className}`}>
      <div className="scroll-x overflow-x-auto [scrollbar-width:none]">
        <ul className={segmentTrackClass}>
          {items.map((item) => (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={item.current ? 'page' : undefined}
                className={segmentItemClass}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <span
        aria-hidden="true"
        className="scroll-x-fade from-ground pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l to-transparent opacity-0"
      />
    </nav>
  );
}

/**
 * The same control for in-card switches (§9.13), with buttons and aria-pressed: for example
 * "2D | 3D" later. The caller owns the state.
 */
export function SegmentedButtons({
  label,
  children,
}: {
  /** The group's accessible name. */
  label: string;
  /** `<button type="button" aria-pressed={…} className={segmentItemClass}>` items. */
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className={segmentTrackClass}>
      {children}
    </div>
  );
}

/**
 * The icon button (§9.1): a 40 px circle (44 on touch) with an aria-label and a matching tooltip
 * (title). For hero controls, the rail toggle and close.
 */
export function IconButton({
  icon,
  label,
  className = '',
  ...rest
}: { icon: IconName; label: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`${iconButtonClass} ${className}`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}

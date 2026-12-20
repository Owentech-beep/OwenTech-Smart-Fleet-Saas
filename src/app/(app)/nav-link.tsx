'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Active on its own page and the pages under it (or under `match`, for a section). */
export function NavLink({
  href,
  match,
  children,
}: {
  href: string;
  match?: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const root = match ?? href;
  const active = path === href || path === root || path.startsWith(`${root}/`);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
        active ? 'bg-ink text-canvas' : 'text-muted hover:text-ink hover:bg-canvas'
      }`}
    >
      {children}
    </Link>
  );
}

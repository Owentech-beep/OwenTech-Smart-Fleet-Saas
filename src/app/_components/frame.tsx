// Page frames: the centred card for sign-in style pages, and the permission-denied panel.
import Link from 'next/link';
import type { ReactNode } from 'react';

export function Wordmark() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight">
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
        <rect width="26" height="26" rx="8" className="fill-accent" />
        <path d="M6 16h10l4-6H10z" fill="white" />
      </svg>
      SmartFleet
    </Link>
  );
}

export function AuthFrame({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <Wordmark />
      <section className="bg-panel border-line flex flex-col gap-5 rounded-[var(--radius-panel)] border p-6 sm:p-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {intro ? <div className="text-muted leading-relaxed">{intro}</div> : null}
        </header>
        {children}
      </section>
    </main>
  );
}

/** 403: says which permission is missing, so an admin knows what to grant. */
export function Forbidden({ permission, what }: { permission: string; what: string }) {
  return (
    <section className="bg-panel border-line flex max-w-xl flex-col gap-3 rounded-[var(--radius-panel)] border p-6">
      <h1 className="text-xl font-extrabold">You can’t open {what}</h1>
      <p className="text-muted leading-relaxed">
        Your role doesn’t include the{' '}
        <code className="bg-canvas rounded px-1.5 py-0.5 text-sm">{permission}</code> permission. Ask an Owner
        or Admin in your company to change your role if you need it.
      </p>
      <Link href="/dashboard" className="text-accent-ink font-semibold underline underline-offset-4">
        Back to the dashboard
      </Link>
    </section>
  );
}

export function PageHeader({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex max-w-2xl flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {intro ? <p className="text-muted leading-relaxed">{intro}</p> : null}
      </div>
      {children}
    </header>
  );
}

export function Panel({
  title,
  children,
  intro,
}: {
  title?: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bg-panel border-line flex flex-col gap-4 rounded-[var(--radius-panel)] border p-5 sm:p-6">
      {title ? (
        <header className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">{title}</h2>
          {intro ? <p className="text-muted text-sm leading-relaxed">{intro}</p> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

'use client';
// Unexpected failures (blueprint §9.10). Details are logged on the server and never shown here.
import Link from 'next/link';
import { Icon } from '../_components/icons';
import { buttonClass } from '../_components/styles';

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="bg-surface border-rule flex max-w-xl flex-col gap-3 rounded-sm border p-4 lg:p-5">
      <h1 className="text-heading flex items-center gap-2">
        <Icon name="triangle-alert" className="text-muted size-5 shrink-0" />
        This page didn&apos;t load
      </h1>
      <p className="text-muted max-w-read">
        Something went wrong on our side. Your data is safe. Try again, and if it keeps happening, contact
        OwenTech support.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={reset} className={buttonClass('secondary')}>
          Try again
        </button>
        <Link href="/dashboard" className={buttonClass('quiet')}>
          Back to the dashboard
        </Link>
      </div>
    </section>
  );
}

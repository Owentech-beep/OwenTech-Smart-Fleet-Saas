'use client';
// Unexpected failures (blueprint §9.10). Details are logged on the server and never shown here.
import Link from 'next/link';
import { Icon } from '../_components/icons';
import { buttonClass, cardClass, cardPadding, iconChipClass } from '../_components/styles';

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className={`${cardClass} ${cardPadding} flex max-w-xl flex-col gap-3`}>
      <h1 className="text-heading flex items-center gap-3">
        <span aria-hidden="true" className={iconChipClass}>
          <Icon name="triangle-alert" />
        </span>
        This page didn&apos;t load
      </h1>
      <p className="text-muted max-w-read text-pretty">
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

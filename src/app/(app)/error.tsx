'use client';

// Unexpected failures. Details are logged on the server and never shown here.
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="bg-panel border-line flex max-w-xl flex-col gap-3 rounded-[var(--radius-panel)] border p-6">
      <h1 className="text-xl font-extrabold">This page didn&apos;t load</h1>
      <p className="text-muted leading-relaxed">
        Something went wrong on our side. Your data is safe. Try again, and if it keeps happening, contact
        OwenTech support.
      </p>
      <button
        type="button"
        onClick={reset}
        className="bg-accent w-fit rounded-xl px-4 py-2.5 text-sm font-bold text-white"
      >
        Try again
      </button>
    </section>
  );
}

export default function Loading() {
  return (
    <div role="status" className="text-muted flex items-center gap-3 py-10">
      <span className="border-line border-t-accent size-5 animate-spin rounded-full border-2 motion-reduce:animate-none" />
      Loading…
    </div>
  );
}

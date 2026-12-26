export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex animate-pulse flex-col gap-6">
      <span className="sr-only">Memuat…</span>
      <div className="h-80 rounded-hero bg-soft" />
      <div className="flex flex-wrap gap-6">
        <div className="h-72 min-w-72 flex-1 rounded-card bg-white/70" />
        <div className="h-72 min-w-72 flex-1 rounded-card bg-white/70" />
        <div className="h-72 min-w-72 flex-1 rounded-card bg-white/70" />
      </div>
    </div>
  );
}

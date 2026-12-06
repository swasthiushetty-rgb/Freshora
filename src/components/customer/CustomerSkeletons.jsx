export function ProductGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Loading menu">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-3xl border border-beige bg-white p-4 animate-pulse space-y-3"
        >
          <div className="aspect-[4/3] w-full rounded-2xl bg-beige/60" />
          <div className="h-4 w-1/3 rounded bg-beige/60" />
          <div className="h-5 w-3/4 rounded bg-beige/70" />
          <div className="h-4 w-1/2 rounded bg-beige/50" />
        </div>
      ))}
    </div>
  );
}

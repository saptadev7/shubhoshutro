export function PageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-3 w-24 rounded-full bg-line" />
        <div className="h-8 w-56 rounded-lg bg-line" />
        <div className="h-4 w-72 max-w-full rounded-lg bg-paper" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-[72px] rounded-[12px] border border-line bg-paper/70" />
        <div className="h-[72px] rounded-[12px] border border-line bg-paper/70" />
        <div className="h-[72px] rounded-[12px] border border-line bg-paper/70" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="h-72 rounded-2xl border border-line bg-paper/60" />
        <div className="h-72 rounded-2xl border border-line bg-paper/60" />
        <div className="hidden h-72 rounded-2xl border border-line bg-paper/60 xl:block" />
      </div>
    </div>
  );
}

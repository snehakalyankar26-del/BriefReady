export function AnalysisSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Analysing client messages"
      data-testid="analysis-loading-skeleton"
      className="mx-auto max-w-6xl space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-6 w-56 animate-pulse rounded-md bg-stone-200" />
          <div className="h-4 w-72 animate-pulse rounded-md bg-stone-200/80" />
        </div>
        <div className="h-9 w-40 animate-pulse rounded-lg bg-stone-200" />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-5">
          <div className="h-5 w-36 animate-pulse rounded bg-stone-200" />
          <div className="h-24 w-full animate-pulse rounded-lg bg-stone-100" />
          <div className="h-20 w-full animate-pulse rounded-lg bg-stone-100" />
        </div>

        <div className="space-y-4 lg:col-span-7">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-xl border border-stone-200 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-5 w-28 animate-pulse rounded-full bg-stone-200" />
                <div className="h-5 w-8 animate-pulse rounded-full bg-stone-200" />
              </div>
              <div className="h-16 w-full animate-pulse rounded-lg bg-stone-100" />
              <div className="h-16 w-full animate-pulse rounded-lg bg-stone-100" />
            </div>
          ))}
        </div>
      </div>

      <span className="sr-only">Reviewing client messages and verifying quotes...</span>
    </div>
  );
}

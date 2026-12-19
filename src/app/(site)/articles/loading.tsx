export default function ArticlesLoading() {
  return (
    <div aria-busy="true" aria-label="Loading articles">
      <section className="border-b border-line px-5 py-9 md:px-10 md:py-12">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="h-3.5 w-36 animate-pulse rounded bg-white/10" />
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="h-3 w-32 animate-pulse rounded bg-white/10" />
              <div className="h-12 w-52 animate-pulse rounded-md bg-white/10" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-white/[0.06]" />
            </div>
            <div className="flex gap-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-8 w-20 animate-pulse rounded bg-white/10" />
              ))}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_240px_auto]">
            <div className="h-11 animate-pulse rounded bg-white/[0.07]" />
            <div className="h-11 animate-pulse rounded bg-white/[0.07]" />
            <div className="h-11 w-24 animate-pulse rounded bg-white/10" />
          </div>
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-7 w-20 shrink-0 animate-pulse rounded-full bg-white/[0.07]" />
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-8 md:px-10 md:py-12">
        <div className="mx-auto max-w-7xl space-y-10">
          {/* Featured spotlight skeleton */}
          <div className="grid overflow-hidden rounded-lg border border-line bg-forest/30 lg:grid-cols-[1.2fr_1fr]">
            <div className="aspect-[16/10] animate-pulse bg-white/[0.06] lg:min-h-[320px]" />
            <div className="flex flex-col justify-between p-6 md:p-8">
              <div className="space-y-4">
                <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
                <div className="h-9 w-full animate-pulse rounded bg-white/10" />
                <div className="h-9 w-3/4 animate-pulse rounded bg-white/10" />
                <div className="h-4 w-full animate-pulse rounded bg-white/[0.06]" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-white/[0.06]" />
              </div>
              <div className="mt-8 flex items-center gap-3">
                <div className="size-10 animate-pulse rounded-full bg-white/10" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 animate-pulse rounded bg-white/10" />
                  <div className="h-3 w-20 animate-pulse rounded bg-white/[0.06]" />
                </div>
              </div>
            </div>
          </div>

          {/* 3-column grid skeleton */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="overflow-hidden rounded-lg border border-line bg-forest/30">
                <div className="aspect-[16/9] animate-pulse bg-white/[0.06]" />
                <div className="space-y-3 p-4 sm:p-5">
                  <div className="h-4 w-28 animate-pulse rounded bg-white/10" />
                  <div className="h-5 w-full animate-pulse rounded bg-white/10" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-white/[0.06]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

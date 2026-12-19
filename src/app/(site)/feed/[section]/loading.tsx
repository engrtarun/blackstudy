export default function FeedSectionLoading() {
  return (
    <div
      className="min-h-dvh bg-black px-4 pb-16 pt-6 text-paper sm:px-6 md:px-10 lg:pt-8"
      aria-busy="true"
      aria-label="Loading section"
    >
      <div className="mx-auto max-w-[1440px]">
        {/* Header skeleton */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-3">
            <div className="h-3.5 w-24 animate-pulse rounded bg-white/10" />
            <div className="h-9 w-56 animate-pulse rounded-md bg-white/10 sm:w-72" />
            <div className="h-4 w-72 animate-pulse rounded bg-white/[0.06] sm:w-96" />
          </div>
          <div className="flex gap-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="h-8 w-16 animate-pulse rounded-full bg-white/10"
              />
            ))}
          </div>
        </div>

        {/* Search & sort bar skeleton */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="h-9 w-full max-w-sm animate-pulse rounded-full bg-white/[0.07]" />
          <div className="h-8 w-36 animate-pulse rounded-full bg-white/[0.07]" />
        </div>

        {/* Card grid shimmer tiles */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }).map((_, index) => (
            <div
              key={index}
              className="relative aspect-video overflow-hidden rounded-[6px] bg-white/[0.05]"
            >
              <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent" />
              <div className="absolute right-2 top-2 h-4 w-12 rounded-[3px] bg-white/15" />
              <div className="absolute inset-x-3 bottom-3 space-y-1.5">
                <div className="h-3.5 w-3/4 rounded bg-white/15" />
                <div className="h-2.5 w-1/2 rounded bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Route-level loading skeleton for hub pages without dynamic children.
 *
 * Keep this scoped to leaf hubs (`/feed`, `/exams`, `/calendar`). A
 * `loading.tsx` higher in the tree opens a Suspense boundary for every page
 * below it, which forces Next to commit `200 OK` before a detail page can call
 * `notFound()` — that produced soft 404s for missing articles and resources.
 */
export function RouteLoading() {
  return (
    <div className="px-5 py-12 md:px-10 md:py-16" aria-busy="true" aria-label="Loading">
      <div className="mx-auto max-w-6xl animate-pulse">
        <div className="h-2.5 w-28 rounded-full bg-card" />
        <div className="mt-6 h-12 w-3/4 max-w-xl rounded-sm bg-card" />
        <div className="mt-3 h-4 w-1/2 max-w-md rounded-sm bg-card" />
        <div className="mt-12 space-y-4">
          {[0, 1, 2, 3, 4].map((item) => (
            <div key={item} className="h-20 rounded-sm border border-line bg-forest/40" />
          ))}
        </div>
      </div>
    </div>
  );
}

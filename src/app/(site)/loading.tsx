export default function SiteLoading() {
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

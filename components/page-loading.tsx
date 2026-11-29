/** Shown at once while a page fetches its data. */
export function PageLoading() {
  return (
    <div role="status" className="flex animate-pulse flex-col gap-4">
      <span className="sr-only">Loading</span>
      <div className="h-7 w-48 bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((box) => (
          <div key={box} className="h-28 bg-muted" />
        ))}
      </div>
      <div className="h-48 bg-muted" />
    </div>
  )
}

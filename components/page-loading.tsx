import { Skeleton } from "@/components/ui/skeleton"

/** Shown at once while a page fetches its data. */
export function PageLoading({
  variant = "cards",
}: {
  variant?: "cards" | "table" | "detail"
}) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-5">
      <span className="sr-only">Loading</span>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>
      {variant !== "detail" && (
        <div className="flex gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-8 w-32" />
        </div>
      )}
      {variant === "cards" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((box) => (
            <div key={box} className="flex flex-col gap-3 border p-4">
              <div className="flex justify-between">
                <Skeleton className="size-8" />
                <Skeleton className="h-5 w-16" />
              </div>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      )}
      {variant === "table" && (
        <div className="flex flex-col border">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
            <div key={row} className="flex gap-4 border-b p-3 last:border-0">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-1/6" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      )}
      {variant === "detail" && (
        <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
          <Skeleton className="h-72" />
          <Skeleton className="h-48" />
        </div>
      )}
    </div>
  )
}

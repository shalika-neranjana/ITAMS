import { LandmarkIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** The emblem alone, for narrow places. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center bg-primary text-primary-foreground",
        className
      )}
    >
      {/* Replace with the official Emblem of Sri Lanka image. */}
      <LandmarkIcon aria-hidden className="size-4.5" />
    </span>
  )
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandMark />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold">
          {compact ? "NIPO ITAMS" : "IT Assets Management System"}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {compact
            ? "IT Assets Management"
            : "National Intellectual Property Office of Sri Lanka"}
        </p>
      </div>
    </div>
  )
}

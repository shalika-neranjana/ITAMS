import { LandmarkIcon } from "lucide-react"

export function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {/* Replace with the official Emblem of Sri Lanka image. */}
      <LandmarkIcon aria-hidden className="size-8 shrink-0 text-link" />
      <div className="min-w-0 leading-tight">
        <p className="text-sm font-semibold">IT Assets Management System</p>
        <p className="text-xs text-muted-foreground">
          National Intellectual Property Office of Sri Lanka
        </p>
      </div>
    </div>
  )
}

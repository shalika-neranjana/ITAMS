import {
  CableIcon,
  HardDriveIcon,
  KeyboardIcon,
  LaptopIcon,
  MonitorIcon,
  MouseIcon,
  NetworkIcon,
  PackageIcon,
  PrinterIcon,
  ServerIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"

import { StatusBadge } from "@/components/page-parts"
import { Card, CardContent } from "@/components/ui/card"
import type { Asset } from "@/lib/appwrite/db"
import { TYPES, type CategoryKey, type TypeKey } from "@/lib/catalog"

const CATEGORY_ICONS: Record<CategoryKey, LucideIcon> = {
  computing: LaptopIcon,
  display: MonitorIcon,
  input: KeyboardIcon,
  power: ZapIcon,
  printing: PrinterIcon,
  network: NetworkIcon,
  cables: CableIcon,
  storage: HardDriveIcon,
  components: PackageIcon,
  other: PackageIcon,
}

const TYPE_ICONS: Partial<Record<TypeKey, LucideIcon>> = {
  desktop: MonitorIcon,
  server: ServerIcon,
  mouse: MouseIcon,
}

/** Whether the person holding a device can use it. */
export function deviceHealth(asset: Asset) {
  if (asset.status === "missing") return { label: "Missing", bad: true }
  if (asset.status === "under_repair") {
    return { label: "Under repair", bad: true }
  }
  if (asset.condition === "faulty" || asset.condition === "beyond_repair") {
    return { label: "Faulty", bad: true }
  }
  return { label: "Working", bad: false }
}

export function HealthBadge({ asset }: { asset: Asset }) {
  const { label, bad } = deviceHealth(asset)
  return (
    <StatusBadge tone={bad ? "destructive" : "success"}>{label}</StatusBadge>
  )
}

/** The picture of a kind of device. */
export function DeviceIcon({
  asset,
  className,
}: {
  asset: Asset
  className?: string
}) {
  const Icon =
    TYPE_ICONS[asset.type] ?? CATEGORY_ICONS[TYPES[asset.type].category]
  return <Icon aria-hidden className={className} />
}

/** One device. Every role sees the same card, with their own actions. */
export function DeviceCard({
  asset,
  href,
  badge,
  details = [],
  children,
}: {
  asset: Asset
  href: string
  badge?: React.ReactNode
  details?: [label: string, value: React.ReactNode][]
  children?: React.ReactNode
}) {
  const type = TYPES[asset.type]

  return (
    // The whole card opens the device; its own buttons sit above the link.
    <Card className="relative transition-shadow hover:shadow-md hover:ring-foreground/20 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <CardContent className="flex h-full flex-col gap-3 text-sm">
        <div className="flex items-start justify-between gap-2">
          <span className="flex size-9 items-center justify-center bg-muted text-muted-foreground">
            <DeviceIcon asset={asset} className="size-5" />
          </span>
          {badge ?? <HealthBadge asset={asset} />}
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold">
            <Link
              href={href}
              className="outline-none after:absolute after:inset-0 hover:underline"
            >
              {type.label}
            </Link>
          </h2>
          <p className="truncate">
            {asset.brand} {asset.model}
          </p>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {asset.assetTag}
          </p>
        </div>
        {details.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="min-w-0 truncate">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {children && (
          <div className="relative z-10 mt-auto flex flex-wrap gap-2 border-t pt-3">
            {children}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function CardGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
  )
}

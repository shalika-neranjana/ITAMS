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

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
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
  return <Badge variant={bad ? "destructive" : "secondary"}>{label}</Badge>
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
  const Icon = TYPE_ICONS[asset.type] ?? CATEGORY_ICONS[type.category]

  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-3 text-sm">
        <div className="flex items-start justify-between gap-2">
          <Icon aria-hidden className="size-8 text-muted-foreground" />
          {badge ?? <HealthBadge asset={asset} />}
        </div>
        <div className="min-w-0">
          <h2 className="font-semibold">
            <Link href={href} className="hover:underline">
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
        <div className="mt-auto flex flex-wrap gap-2">
          <Link
            href={href}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View details
          </Link>
          {children}
        </div>
      </CardContent>
    </Card>
  )
}

export function CardGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
  )
}

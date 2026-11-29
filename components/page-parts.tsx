import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  ASSET_STATUSES,
  IP_STATUSES,
  type AssetStatus,
  type IpStatus,
} from "@/lib/itams"

export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string
  description?: string
  /** The list this page was opened from. */
  back?: { href: string; label: string }
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {back && (
          <Link
            href={back.href}
            className="mb-2 flex w-fit items-center gap-1 text-xs text-link hover:underline"
          >
            <ArrowLeftIcon aria-hidden className="size-3" />
            Back to {back.label}
          </Link>
        )}
        <h1 className="text-lg font-semibold">{title}</h1>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </div>
  )
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  const variant = {
    available: "secondary",
    assigned: "default",
    reserved: "outline",
    under_repair: "outline",
    retired: "secondary",
    disposed: "destructive",
    missing: "destructive",
  } as const
  return <Badge variant={variant[status]}>{ASSET_STATUSES[status]}</Badge>
}

export function IpStatusBadge({ status }: { status: IpStatus }) {
  const variant = {
    free: "secondary",
    assigned: "default",
    reserved: "outline",
  } as const
  return <Badge variant={variant[status]}>{IP_STATUSES[status]}</Badge>
}

export const PAGE_SIZE = 25

export function pageNumber(value: string | string[] | undefined) {
  const page = Number(value)
  return Number.isInteger(page) && page > 0 ? page : 1
}

export function Pagination({
  path,
  params,
  page,
  total,
}: {
  path: string
  params: Record<string, string>
  page: number
  total: number
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (pages === 1 && page === 1) return null

  const href = (to: number) =>
    `${path}?${new URLSearchParams({ ...params, page: String(to) })}`
  const link = buttonVariants({ variant: "outline", size: "sm" })

  return (
    <nav aria-label="Pages" className="flex items-center gap-3 text-xs">
      {page > 1 && (
        <Link className={link} href={href(Math.min(page - 1, pages))}>
          Previous
        </Link>
      )}
      <span className="text-muted-foreground">
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Link className={link} href={href(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  )
}

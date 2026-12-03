import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "lucide-react"
import Link from "next/link"

import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  ASSET_STATUSES,
  IP_STATUSES,
  type AssetStatus,
  type IpStatus,
} from "@/lib/itams"
import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string
  description?: React.ReactNode
  /** The list this page was opened from, shown as a breadcrumb. */
  back?: { href: string; label: string }
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      {back && (
        <nav aria-label="Breadcrumb">
          <ol className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <li>
              <Link
                href={back.href}
                className="capitalize hover:text-foreground hover:underline"
              >
                {back.label}
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRightIcon className="size-3" />
            </li>
            <li aria-current="page" className="truncate text-foreground">
              {title}
            </li>
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {children && (
          <div className="flex flex-wrap items-center gap-2">{children}</div>
        )}
      </div>
    </div>
  )
}

type Tone = React.ComponentProps<typeof Badge>["variant"]

/** A badge with a coloured marker, so status isn't told by colour alone. */
export function StatusBadge({
  tone,
  children,
}: {
  tone: Tone
  children: React.ReactNode
}) {
  return (
    <Badge variant={tone}>
      <span aria-hidden className="size-1.5 shrink-0 bg-current opacity-80" />
      {children}
    </Badge>
  )
}

const ASSET_TONES: Record<AssetStatus, Tone> = {
  available: "success",
  assigned: "info",
  reserved: "warning",
  under_repair: "warning",
  retired: "secondary",
  disposed: "destructive",
  missing: "destructive",
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  return (
    <StatusBadge tone={ASSET_TONES[status]}>
      {ASSET_STATUSES[status]}
    </StatusBadge>
  )
}

const IP_TONES: Record<IpStatus, Tone> = {
  free: "success",
  assigned: "info",
  reserved: "warning",
}

export function IpStatusBadge({ status }: { status: IpStatus }) {
  return (
    <StatusBadge tone={IP_TONES[status]}>{IP_STATUSES[status]}</StatusBadge>
  )
}

/** A message for a list with nothing in it, with what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  title: string
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 border border-dashed px-6 py-12 text-center",
        className
      )}
    >
      {Icon && (
        <div className="mb-1 flex size-10 items-center justify-center bg-muted text-muted-foreground">
          <Icon aria-hidden className="size-5" />
        </div>
      )}
      <p className="text-sm font-medium">{title}</p>
      {description && (
        <p className="max-w-sm text-xs text-muted-foreground">{description}</p>
      )}
      {children && <div className="mt-2 flex gap-2">{children}</div>}
    </div>
  )
}

/** Links that switch between views of one page, such as open and closed. */
export function LinkTabs({
  label,
  tabs,
  active,
}: {
  label: string
  tabs: { key: string; href: string; label: string; count?: number }[]
  active: string
}) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "-mb-px flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
            tab.key === active && "border-primary text-foreground"
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className="bg-muted px-1.5 py-px text-[0.65rem] tabular-nums">
              {tab.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  )
}

/** The filters in use, each removable on its own. */
export function FilterChips({
  path,
  params,
  labels,
}: {
  path: string
  params: Record<string, string>
  /** What to show for each filter, by its parameter name. */
  labels: Record<string, string | undefined>
}) {
  const active = Object.entries(labels).filter(
    (entry): entry is [string, string] => Boolean(entry[1])
  )
  if (active.length === 0) return null

  const without = (key: string) => {
    const rest = { ...params }
    delete rest[key]
    delete rest.page
    const query = new URLSearchParams(rest).toString()
    return query ? `${path}?${query}` : path
  }
  // Keeps the chosen view and order when clearing.
  const kept = Object.fromEntries(
    Object.entries(params).filter(([key]) => key === "view" || key === "sort")
  )
  const clearAll = new URLSearchParams(kept).toString()

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">Filtered by</span>
      {active.map(([key, text]) => (
        <Link
          key={key}
          href={without(key)}
          className="inline-flex items-center gap-1 border bg-muted/50 px-2 py-0.5 hover:border-foreground/30 hover:bg-muted"
        >
          {text}
          <XIcon aria-hidden className="size-3" />
          <span className="sr-only">Remove this filter</span>
        </Link>
      ))}
      <Link
        href={clearAll ? `${path}?${clearAll}` : path}
        className="text-link hover:underline"
      >
        Clear all
      </Link>
    </div>
  )
}

export const PAGE_SIZE = 25

export function pageNumber(value: string | string[] | undefined) {
  const page = Number(value)
  return Number.isInteger(page) && page > 0 ? page : 1
}

/** Page numbers to show: the first, the last and those near this one. */
function pageList(page: number, pages: number) {
  const wanted = new Set([1, pages, page - 1, page, page + 1])
  const list = [...wanted]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  for (const n of list) {
    const last = out.at(-1)
    if (typeof last === "number" && n - last > 1) out.push("gap")
    out.push(n)
  }
  return out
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
  if (total === 0) return null
  const first = Math.min((page - 1) * PAGE_SIZE + 1, total)
  const last = Math.min(page * PAGE_SIZE, total)

  const href = (to: number) =>
    `${path}?${new URLSearchParams({ ...params, page: String(to) })}`
  const link = buttonVariants({ variant: "outline", size: "icon-sm" })

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
      <p className="text-muted-foreground tabular-nums">
        {first > last ? "No results on this page" : `${first}–${last}`} of{" "}
        {total}
      </p>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-1">
          {page > 1 ? (
            <Link
              className={link}
              href={href(Math.min(page - 1, pages))}
              aria-label="Previous page"
            >
              <ChevronLeftIcon aria-hidden />
            </Link>
          ) : (
            <span className={cn(link, "pointer-events-none opacity-40")}>
              <ChevronLeftIcon aria-hidden />
            </span>
          )}
          {pageList(page, pages).map((n, index) =>
            n === "gap" ? (
              <span
                key={`gap-${index}`}
                className="px-1 text-muted-foreground"
                aria-hidden
              >
                …
              </span>
            ) : (
              <Link
                key={n}
                href={href(n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={`Page ${n}`}
                className={buttonVariants({
                  variant: n === page ? "default" : "ghost",
                  size: "icon-sm",
                  className: "tabular-nums",
                })}
              >
                {n}
              </Link>
            )
          )}
          {page < pages ? (
            <Link className={link} href={href(page + 1)} aria-label="Next page">
              <ChevronRightIcon aria-hidden />
            </Link>
          ) : (
            <span className={cn(link, "pointer-events-none opacity-40")}>
              <ChevronRightIcon aria-hidden />
            </span>
          )}
        </nav>
      )}
    </div>
  )
}

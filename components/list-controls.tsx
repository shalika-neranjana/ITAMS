"use client"

import {
  LayoutGridIcon,
  ListIcon,
  Loader2Icon,
  SearchIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { viewCookie, type View } from "@/lib/preferences"
import { cn } from "@/lib/utils"

/** Keeps a preference for a year. */
export function rememberPreference(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`
}

/** The parameters of a form, without the empty ones. */
function query(form: HTMLFormElement) {
  const params = new URLSearchParams()
  for (const [key, value] of new FormData(form)) {
    if (typeof value === "string" && value.trim()) params.append(key, value)
  }
  return params.toString()
}

/**
 * Search and filters for a list, kept in the address so they survive reloads
 * and can be shared. Choosing an option applies it at once.
 */
export function FilterBar({
  search,
  children,
  more,
  moreCount = 0,
  keep = {},
  className,
}: {
  search?: { placeholder: string; defaultValue: string; label?: string }
  /** Filters always in view, such as selects. */
  children?: React.ReactNode
  /** Less used filters, shown on request. */
  more?: React.ReactNode
  /** How many of the less used filters are set. */
  moreCount?: number
  /** Parameters to keep, such as the view. */
  keep?: Record<string, string>
  className?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  // Open at first when one of them is in use.
  const [showMore, setShowMore] = useState(moreCount > 0)

  const apply = (form: HTMLFormElement) => {
    const qs = query(form)
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname))
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        apply(event.currentTarget)
      }}
      onChange={(event) => {
        if ((event.target as HTMLElement).tagName === "SELECT") {
          apply(event.currentTarget)
        }
      }}
      className={cn("flex flex-wrap items-end gap-2", className)}
    >
      {Object.entries(keep).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      {search && (
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <label htmlFor="list-search" className="sr-only">
            {search.label ?? "Search"}
          </label>
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="list-search"
            name="q"
            type="search"
            maxLength={64}
            placeholder={search.placeholder}
            defaultValue={search.defaultValue}
            className="pl-8"
          />
        </div>
      )}
      {children}
      {more && (
        <Button
          type="button"
          variant="outline"
          aria-expanded={showMore}
          aria-controls="more-filters"
          onClick={() => setShowMore(!showMore)}
        >
          <SlidersHorizontalIcon aria-hidden />
          {showMore ? "Fewer filters" : "More filters"}
          {moreCount > 0 && (
            <span className="bg-primary px-1.5 text-[0.65rem] text-primary-foreground tabular-nums">
              {moreCount}
            </span>
          )}
        </Button>
      )}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? (
          <Loader2Icon aria-hidden className="animate-spin" />
        ) : (
          <SearchIcon aria-hidden />
        )}
        Search
      </Button>
      {more && (
        // Hidden fields still belong to the form.
        <div
          id="more-filters"
          hidden={!showMore}
          className="grid w-full gap-3 border bg-muted/30 p-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {more}
        </div>
      )}
    </form>
  )
}

/** Switches a list between cards and a table, and remembers the choice. */
export function ViewToggle({ list, view }: { list: string; view: View }) {
  const router = useRouter()
  const pathname = usePathname()
  const [, startTransition] = useTransition()

  const choose = (next: View) => {
    rememberPreference(viewCookie(list), next)
    const params = new URLSearchParams(window.location.search)
    params.set("view", next)
    startTransition(() => router.replace(`${pathname}?${params}`))
  }

  const options = [
    { value: "cards", label: "Card view", Icon: LayoutGridIcon },
    { value: "table", label: "Table view", Icon: ListIcon },
  ] as const

  return (
    <div role="group" aria-label="View" className="flex border">
      {options.map(({ value, label, Icon }) => (
        <Tooltip key={value}>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant={view === value ? "secondary" : "ghost"}
                size="icon"
                aria-pressed={view === value}
                aria-label={label}
                onClick={() => choose(value)}
              />
            }
          >
            <Icon aria-hidden />
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

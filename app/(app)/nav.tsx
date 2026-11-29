"use client"

import {
  ArrowLeftRightIcon,
  BellIcon,
  BoxesIcon,
  ClipboardListIcon,
  FileClockIcon,
  InboxIcon,
  LaptopIcon,
  LayoutDashboardIcon,
  MapPinIcon,
  MenuIcon,
  NetworkIcon,
  PackageCheckIcon,
  PackageIcon,
  SettingsIcon,
  ShapesIcon,
  TagIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
  WrenchIcon,
  XIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const ICONS = {
  "/dashboard": LayoutDashboardIcon,
  "/my-devices": LaptopIcon,
  "/my-requests": ClipboardListIcon,
  "/my-returns": Undo2Icon,
  "/notifications": BellIcon,
  "/inventory": BoxesIcon,
  "/stock": PackageIcon,
  "/ip-tracker": NetworkIcon,
  "/tasks": WrenchIcon,
  "/requests": InboxIcon,
  "/returns": PackageCheckIcon,
  "/movements": ArrowLeftRightIcon,
  "/users": UsersIcon,
  "/locations": MapPinIcon,
  "/brands": TagIcon,
  "/suppliers": TruckIcon,
  "/categories": ShapesIcon,
  "/audit-logs": FileClockIcon,
  "/settings": SettingsIcon,
}

export type NavGroup = {
  label: string
  items: { href: keyof typeof ICONS; label: string }[]
}

/**
 * The unread notification count. The layout isn't rendered again when moving
 * between pages, so it is also fetched on each change of page.
 */
function useUnread(initial: number, pathname: string) {
  const [count, setCount] = useState(initial)
  // A newer count from the server, such as after saving, replaces ours.
  const [seen, setSeen] = useState(initial)
  if (seen !== initial) {
    setSeen(initial)
    setCount(initial)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetch("/notifications/unread", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { count: number } | null) => {
        if (data) setCount(data.count)
      })
      // The count shown stays if the request fails or is replaced.
      .catch(() => {})
    return () => controller.abort()
  }, [pathname])

  return count
}

export function Nav({
  groups,
  unread: initialUnread,
}: {
  groups: NavGroup[]
  unread: number
}) {
  const pathname = usePathname()
  const unread = useUnread(initialUnread, pathname)
  // Small screens only: the page the menu was opened on, so that moving to
  // another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)
  const current = groups
    .flatMap((group) => group.items)
    .find((item) => isActive(item.href))

  return (
    <nav
      aria-label="Main"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpenOn(null)
      }}
      className="shrink-0 border-b md:w-52 md:border-r md:border-b-0"
    >
      <div className="flex items-center gap-3 p-2 md:hidden">
        <Button
          type="button"
          variant="outline"
          size="lg"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpenOn(open ? null : pathname)}
        >
          {open ? <XIcon aria-hidden /> : <MenuIcon aria-hidden />}
          Menu
          {!open && unread > 0 && (
            <Badge>
              {unread}
              <span className="sr-only"> unread notifications</span>
            </Badge>
          )}
        </Button>
        <span className="truncate text-xs text-muted-foreground">
          {current?.label}
        </span>
      </div>

      {/* Stays in view while the page scrolls, with a scroll of its own. */}
      <div
        id="main-menu"
        className={cn(
          "flex-col gap-1 p-2 md:sticky md:top-0 md:flex md:max-h-svh md:overflow-y-auto",
          open ? "flex" : "hidden"
        )}
      >
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <p className="px-3 pt-2 pb-1 text-xs text-muted-foreground">
              {group.label}
            </p>
            {group.items.map(({ href, label }) => {
              const Icon = ICONS[href]
              const active = isActive(href)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  // Also closes the menu when the current page is chosen.
                  onClick={() => setOpenOn(null)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2.5 text-xs font-medium hover:bg-muted md:py-2",
                    active && "bg-primary/10 text-link"
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {label}
                  {href === "/notifications" && unread > 0 && (
                    <Badge className="ml-auto">{unread}</Badge>
                  )}
                </Link>
              )
            })}
          </div>
        ))}
      </div>
    </nav>
  )
}

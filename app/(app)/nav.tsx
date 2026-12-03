"use client"

import {
  ArrowLeftRightIcon,
  BellIcon,
  BoxesIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  ClipboardListIcon,
  FileClockIcon,
  InboxIcon,
  LaptopIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MapPinIcon,
  MenuIcon,
  MonitorIcon,
  MoonIcon,
  NetworkIcon,
  PackageCheckIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlusIcon,
  SettingsIcon,
  ShapesIcon,
  SunIcon,
  TagIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
  WrenchIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { startTransition, useEffect, useState } from "react"

import { logout } from "@/app/(auth)/actions"
import { Brand, BrandMark } from "@/components/brand"
import { rememberPreference } from "@/components/list-controls"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { SIDEBAR_COOKIE } from "@/lib/preferences"
import { cn } from "@/lib/utils"

const ICONS = {
  "/dashboard": LayoutDashboardIcon,
  "/my-devices": LaptopIcon,
  "/my-requests": ClipboardListIcon,
  "/my-returns": Undo2Icon,
  "/notifications": BellIcon,
  "/inventory": BoxesIcon,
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

export type QuickAction = { href: string; label: string }

/** Names of the parts of a path below a menu page, for the breadcrumb. */
const SEGMENTS: Record<string, string> = {
  new: "New",
  bulk: "Bulk items",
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

function Count({ value, className }: { value: number; className?: string }) {
  if (value <= 0) return null
  return (
    <span
      className={cn(
        "min-w-4 bg-primary px-1 text-center text-[0.65rem] leading-4 font-semibold text-primary-foreground tabular-nums",
        className
      )}
    >
      {value > 99 ? "99+" : value}
    </span>
  )
}

function NavLinks({
  groups,
  unread,
  activeHref,
  collapsed = false,
  onNavigate,
}: {
  groups: NavGroup[]
  unread: number
  activeHref?: string
  collapsed?: boolean
  onNavigate?: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <p
            className={cn(
              "px-3 pb-1 text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase",
              collapsed && "sr-only"
            )}
          >
            {group.label}
          </p>
          {group.items.map(({ href, label }) => {
            const Icon = ICONS[href]
            const active = href === activeHref
            const count = href === "/notifications" ? unread : 0
            const link = (
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? label : undefined}
                onClick={onNavigate}
                className={cn(
                  "relative flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
                  active &&
                    "bg-primary/10 text-link before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:bg-primary hover:bg-primary/15 hover:text-link",
                  collapsed && "justify-center px-0"
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
                {!collapsed && <Count value={count} className="ml-auto" />}
                {collapsed && count > 0 && (
                  <span
                    aria-hidden
                    className="absolute top-1.5 right-3 size-1.5 bg-primary"
                  />
                )}
                {count > 0 && <span className="sr-only">, {count} unread</span>}
              </Link>
            )
            return collapsed ? (
              <Tooltip key={href}>
                <TooltipTrigger render={link} />
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ) : (
              <div key={href}>{link}</div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function Breadcrumbs({
  groups,
  pathname,
  activeHref,
}: {
  groups: NavGroup[]
  pathname: string
  activeHref?: string
}) {
  const group = groups.find((g) => g.items.some((i) => i.href === activeHref))
  const item = group?.items.find((i) => i.href === activeHref)
  if (!group || !item) return null

  const rest = pathname.slice(item.href.length).split("/").filter(Boolean)
  const crumbs: { href: string; label: string }[] = [
    { href: item.href, label: item.label },
  ]
  let path = item.href
  for (const segment of rest) {
    path += `/${segment}`
    crumbs.push({ href: path, label: SEGMENTS[segment] ?? "Details" })
  }

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-xs">
        <li className="hidden text-muted-foreground sm:block">{group.label}</li>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1
          return (
            <li key={crumb.href} className="flex min-w-0 items-center gap-1.5">
              <ChevronRightIcon
                aria-hidden
                className={cn(
                  "size-3 shrink-0 text-muted-foreground",
                  index === 0 && "hidden sm:block"
                )}
              />
              {last ? (
                <span aria-current="page" className="truncate font-medium">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="truncate text-muted-foreground hover:text-foreground"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function UserMenu({
  name,
  email,
  role,
}: {
  name: string
  email: string
  role: string
}) {
  const { theme, setTheme } = useTheme()
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-9 gap-2 px-1.5"
            aria-label={`Account menu for ${name}`}
          />
        }
      >
        <span
          aria-hidden
          className="flex size-7 items-center justify-center bg-primary text-[0.65rem] font-semibold text-primary-foreground"
        >
          {initials || "?"}
        </span>
        <span className="hidden max-w-36 text-left leading-tight lg:block">
          <span className="block truncate text-xs font-medium">{name}</span>
          <span className="block truncate text-[0.65rem] text-muted-foreground">
            {role}
          </span>
        </span>
        <ChevronsUpDownIcon
          aria-hidden
          className="hidden text-muted-foreground lg:block"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="truncate text-xs font-medium text-foreground">
              {name}
            </span>
            <span className="truncate font-normal">{email}</span>
            <span className="truncate font-normal">{role}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={theme ?? "system"}
            onValueChange={(value) => setTheme(value as string)}
          >
            <DropdownMenuRadioItem value="light">
              <SunIcon aria-hidden />
              Light
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <MoonIcon aria-hidden />
              Dark
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <MonitorIcon aria-hidden />
              System
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => startTransition(() => logout())}
        >
          <LogOutIcon aria-hidden />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function QuickActions({ actions }: { actions: QuickAction[] }) {
  if (actions.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="lg" aria-label="Quick actions" />}
      >
        <PlusIcon aria-hidden />
        <span className="hidden sm:inline">New</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Quick actions</DropdownMenuLabel>
          {actions.map((action) => (
            <DropdownMenuItem
              key={action.href}
              render={<Link href={action.href} />}
            >
              {action.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The sidebar, top bar and page area around every signed-in page. */
export function AppShell({
  groups,
  unread: initialUnread,
  user,
  quickActions,
  defaultCollapsed,
  children,
}: {
  groups: NavGroup[]
  unread: number
  user: { name: string; email: string; role: string }
  quickActions: QuickAction[]
  defaultCollapsed: boolean
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const unread = useUnread(initialUnread, pathname)
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  // Small screens only: the page the menu was opened on, so that moving to
  // another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const mobileOpen = openOn === pathname

  // The longest menu link the address starts with.
  const activeHref = groups
    .flatMap((group) => group.items)
    .filter(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href

  const toggle = () => {
    const next = !collapsed
    setCollapsed(next)
    rememberPreference(SIDEBAR_COOKIE, next ? "collapsed" : "open")
  }

  return (
    <div className="flex min-h-svh">
      <a
        href="#content"
        className="sr-only bg-background text-xs font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:border focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <aside
        aria-label="Sidebar"
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex",
          collapsed ? "w-14" : "w-60"
        )}
      >
        <Link
          href="/dashboard"
          className={cn(
            "flex h-14 shrink-0 items-center border-b px-3",
            collapsed && "justify-center px-0"
          )}
          aria-label="Dashboard"
        >
          {collapsed ? <BrandMark /> : <Brand compact />}
        </Link>
        <nav aria-label="Main" className="flex-1 overflow-y-auto py-3">
          <NavLinks
            groups={groups}
            unread={unread}
            activeHref={activeHref}
            collapsed={collapsed}
          />
        </nav>
        <div className="border-t p-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size={collapsed ? "icon" : "default"}
                  onClick={toggle}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-expanded={!collapsed}
                  className={cn(
                    "text-muted-foreground",
                    collapsed ? "mx-auto flex" : "w-full justify-start"
                  )}
                />
              }
            >
              {collapsed ? (
                <PanelLeftOpenIcon aria-hidden />
              ) : (
                <>
                  <PanelLeftCloseIcon aria-hidden />
                  Collapse
                </>
              )}
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
        </div>
      </aside>

      <Sheet
        open={mobileOpen}
        onOpenChange={(open) => setOpenOn(open ? pathname : null)}
      >
        <SheetContent side="left" className="w-72 bg-sidebar p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">
            Pages you can open
          </SheetDescription>
          <div className="flex h-14 items-center border-b px-3 pr-12">
            <Brand compact />
          </div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto py-3">
            <NavLinks
              groups={groups}
              unread={unread}
              activeHref={activeHref}
              onNavigate={() => setOpenOn(null)}
            />
          </nav>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur supports-backdrop-filter:bg-background/75 md:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Open menu"
            onClick={() => setOpenOn(pathname)}
          >
            <MenuIcon aria-hidden />
          </Button>
          <div className="min-w-0 flex-1">
            <Breadcrumbs
              groups={groups}
              pathname={pathname}
              activeHref={activeHref}
            />
          </div>
          <QuickActions actions={quickActions} />
          <Tooltip>
            <TooltipTrigger
              render={
                <Link
                  href="/notifications"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon-lg" }),
                    "relative"
                  )}
                  aria-label={
                    unread > 0
                      ? `Notifications, ${unread} unread`
                      : "Notifications"
                  }
                />
              }
            >
              <BellIcon aria-hidden />
              <Count value={unread} className="absolute -top-0.5 -right-0.5" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Notifications</TooltipContent>
          </Tooltip>
          <UserMenu {...user} />
        </header>
        <main
          id="content"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-screen-2xl min-w-0 flex-1 flex-col gap-5 p-4 outline-none md:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  )
}

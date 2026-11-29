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
  NetworkIcon,
  PackageIcon,
  SettingsIcon,
  ShapesIcon,
  TagIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
  WrenchIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"

import { Badge } from "@/components/ui/badge"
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
  "/returns": Undo2Icon,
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
  items: { href: keyof typeof ICONS; label: string; count?: number }[]
}

export function Nav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-52 md:flex-col md:border-r md:border-b-0"
    >
      {groups.map((group) => (
        <Fragment key={group.label}>
          <p className="hidden px-3 pt-3 pb-1 text-xs text-muted-foreground first:pt-1 md:block">
            {group.label}
          </p>
          {group.items.map(({ href, label, count }) => {
            const Icon = ICONS[href]
            const active = pathname === href || pathname.startsWith(`${href}/`)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 text-xs font-medium whitespace-nowrap hover:bg-muted",
                  active && "bg-primary/10 text-link"
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
                {Boolean(count) && <Badge className="ml-auto">{count}</Badge>}
              </Link>
            )
          })}
        </Fragment>
      ))}
    </nav>
  )
}

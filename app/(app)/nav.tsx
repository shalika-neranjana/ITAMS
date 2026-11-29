"use client"

import { BoxesIcon, LayoutDashboardIcon, NetworkIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const ICONS = {
  "/dashboard": LayoutDashboardIcon,
  "/inventory": BoxesIcon,
  "/ip-tracker": NetworkIcon,
}

export type NavItem = { href: keyof typeof ICONS; label: string }

export function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:w-52 md:flex-col md:border-r md:border-b-0"
    >
      {items.map(({ href, label }) => {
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
          </Link>
        )
      })}
    </nav>
  )
}

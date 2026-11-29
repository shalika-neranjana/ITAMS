import Link from "next/link"

import { cn } from "@/lib/utils"

const TABS = {
  devices: { href: "/inventory", label: "Devices" },
  bulk: { href: "/inventory/bulk", label: "Bulk items" },
}

/** Switches between devices recorded one by one and items counted in bulk. */
export function InventoryTabs({ active }: { active: keyof typeof TABS }) {
  return (
    <nav aria-label="Inventory" className="flex gap-1 border-b">
      {Object.entries(TABS).map(([key, tab]) => (
        <Link
          key={key}
          href={tab.href}
          aria-current={key === active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 border-transparent px-3 py-2 text-xs font-medium hover:bg-muted",
            key === active && "border-primary text-link"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

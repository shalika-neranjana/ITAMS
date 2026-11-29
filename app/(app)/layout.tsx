import Link from "next/link"

import { logout } from "@/app/(auth)/actions"
import { Nav, type NavGroup } from "@/app/(app)/nav"
import { Brand } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/auth/user"
import { can, roleNames } from "@/lib/itams"
import { unreadCount } from "@/lib/notifications"

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser()
  const unread = await unreadCount(user.id)

  // The menu only hides links. Each page and action checks the roles itself.
  const manages = can(user.roles, "system:manage")
  const groups: NavGroup[] = [
    {
      label: "My work",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/my-devices", label: "My Devices" },
        { href: "/my-requests", label: "My Requests" },
        { href: "/my-returns", label: "My Returns" },
        { href: "/notifications", label: "Notifications" },
      ],
    },
    {
      label: "Assets",
      items: [
        ...(can(user.roles, "assets:view")
          ? [
              {
                href: "/inventory",
                label: can(user.roles, "assets:edit")
                  ? "Asset Inventory"
                  : "Inventory",
              } as const,
              { href: "/stock", label: "Stock" } as const,
            ]
          : []),
        ...(can(user.roles, "ip:manage")
          ? [{ href: "/ip-tracker", label: "IP Management" } as const]
          : []),
        ...(can(user.roles, "tasks:handle")
          ? [{ href: "/tasks", label: "IT Tasks" } as const]
          : []),
      ],
    },
    {
      label: "Store",
      items: can(user.roles, "requests:handle")
        ? [
            { href: "/requests", label: "Requests" },
            { href: "/returns", label: "Returns" },
            { href: "/movements", label: "Stock Movements" },
          ]
        : [],
    },
    {
      label: "Administration",
      items: manages
        ? [
            { href: "/users", label: "User Management" },
            { href: "/locations", label: "Locations" },
            { href: "/brands", label: "Brands" },
            { href: "/suppliers", label: "Suppliers" },
            { href: "/categories", label: "Asset Categories" },
            { href: "/audit-logs", label: "Audit Logs" },
            { href: "/settings", label: "Settings" },
          ]
        : [],
    },
  ]

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#content"
        className="sr-only bg-background text-xs font-medium focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:border focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <Link href="/dashboard" className="min-w-0">
          <Brand />
        </Link>
        <div className="flex items-center gap-3">
          <div className="text-right leading-tight">
            <p className="text-xs font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">
              {roleNames(user.roles)}
            </p>
          </div>
          <form action={logout}>
            <Button type="submit" variant="outline" size="sm">
              Log out
            </Button>
          </form>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <Nav
          groups={groups.filter((group) => group.items.length > 0)}
          unread={unread}
        />
        <main
          id="content"
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col gap-4 p-4 outline-none md:p-6"
        >
          {children}
        </main>
      </div>
    </div>
  )
}

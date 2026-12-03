import { cookies } from "next/headers"

import { AppShell, type NavGroup, type QuickAction } from "@/app/(app)/nav"
import { requireUser } from "@/lib/auth/user"
import { can, roleNames } from "@/lib/itams"
import { unreadCount } from "@/lib/notifications"
import { SIDEBAR_COOKIE } from "@/lib/preferences"

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser()
  const [unread, jar] = await Promise.all([unreadCount(user.id), cookies()])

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

  // The tasks people start most often, from anywhere.
  const quickActions: QuickAction[] = [
    { href: "/my-requests?new=1", label: "Request a device" },
    ...(can(user.roles, "assets:edit")
      ? [{ href: "/inventory/new", label: "Add a device" }]
      : []),
    ...(can(user.roles, "stock:manage")
      ? [{ href: "/inventory/bulk/new", label: "Add a bulk item" }]
      : []),
    ...(can(user.roles, "ip:manage")
      ? [{ href: "/ip-tracker?add=1", label: "Add an IP address" }]
      : []),
  ]

  return (
    <AppShell
      groups={groups.filter((group) => group.items.length > 0)}
      unread={unread}
      user={{ name: user.name, email: user.email, role: roleNames(user.roles) }}
      quickActions={quickActions}
      defaultCollapsed={jar.get(SIDEBAR_COOKIE)?.value === "collapsed"}
    >
      {children}
    </AppShell>
  )
}

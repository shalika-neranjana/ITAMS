import { logout } from "@/app/(auth)/actions"
import { Nav, type NavItem } from "@/app/(app)/nav"
import { Brand } from "@/components/brand"
import { Button } from "@/components/ui/button"
import { requireUser } from "@/lib/auth/user"
import { can, ROLE_LABELS } from "@/lib/itams"

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser()

  // The menu only hides links. Each page and action checks the role itself.
  const items: NavItem[] = [{ href: "/dashboard", label: "Overview" }]
  if (can(user.role, "inventory:view")) {
    items.push({ href: "/inventory", label: "Inventory" })
  }
  if (can(user.role, "ip:manage")) {
    items.push({ href: "/ip-tracker", label: "IP Tracker" })
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <Brand />
        <div className="flex items-center gap-3">
          <div className="text-right leading-tight">
            <p className="text-xs font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">
              {ROLE_LABELS[user.role]}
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
        <Nav items={items} />
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

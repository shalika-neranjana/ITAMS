import {
  BellIcon,
  BoxesIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  ClipboardListIcon,
  InboxIcon,
  LaptopIcon,
  NetworkIcon,
  PackageCheckIcon,
  SearchXIcon,
  ShieldAlertIcon,
  Undo2Icon,
  UsersIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { PageHeader } from "@/components/page-parts"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { listRows } from "@/lib/appwrite/db"
import { requireUser } from "@/lib/auth/user"
import { can, OPEN_STATUSES, roleNames, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"
import { unreadCount } from "@/lib/notifications"

export const metadata: Metadata = { title: "Dashboard" }

type Table = Parameters<typeof listRows>[0]

/** How many rows match. */
async function count(table: Table, queries: string[] = []) {
  return (await listRows(table, [...queries, Query.limit(1)])).total
}

type Tile = {
  label: string
  value: Promise<number>
  href: string
  icon: LucideIcon
  /** Highlighted when above zero, as something needs doing. */
  attention?: boolean
}

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const user = await requireUser()
  const { denied } = await searchParams
  const locations = await getLocations()
  const mine = Query.equal("userId", user.id)
  const notArchived = Query.isNull("archivedAt")
  const open = Query.equal("status", OPEN_STATUSES)

  const sections: { title: string; tiles: Tile[] }[] = [
    {
      title: "My overview",
      tiles: [
        {
          label: "My devices",
          icon: LaptopIcon,
          href: "/my-devices",
          value: count(TABLES.assets, [
            Query.equal("assignedUserId", user.id),
            notArchived,
          ]),
        },
        {
          label: "Open requests",
          icon: ClipboardListIcon,
          href: "/my-requests",
          value: count(TABLES.requests, [
            mine,
            open,
            Query.notEqual("kind", "return"),
          ]),
        },
        {
          label: "Returns waiting",
          icon: Undo2Icon,
          href: "/my-returns",
          value: count(TABLES.requests, [
            mine,
            open,
            Query.equal("kind", "return"),
          ]),
        },
        {
          label: "Unread notifications",
          icon: BellIcon,
          attention: true,
          href: "/notifications",
          value: unreadCount(user.id),
        },
      ],
    },
  ]

  if (can(user.roles, "assets:view")) {
    sections.push({
      title: "Assets",
      tiles: [
        {
          label: "All devices",
          icon: BoxesIcon,
          href: "/inventory",
          value: count(TABLES.assets, [notArchived]),
        },
        {
          label: "Available",
          icon: CircleCheckIcon,
          href: "/inventory?status=available",
          value: count(TABLES.assets, [
            notArchived,
            Query.equal("status", "available"),
          ]),
        },
        {
          label: "Under repair",
          icon: WrenchIcon,
          href: "/inventory?status=under_repair",
          value: count(TABLES.assets, [
            notArchived,
            Query.equal("status", "under_repair"),
          ]),
        },
        {
          label: "Missing",
          icon: SearchXIcon,
          attention: true,
          href: "/inventory?status=missing",
          value: count(TABLES.assets, [
            notArchived,
            Query.equal("status", "missing"),
          ]),
        },
      ],
    })
  }

  const work: Tile[] = []
  if (can(user.roles, "requests:handle")) {
    work.push(
      {
        label: "Requests to decide",
        icon: InboxIcon,
        attention: true,
        href: "/requests",
        value: count(TABLES.requests, [
          Query.equal("status", "pending"),
          Query.equal("kind", ["new", "replacement"]),
        ]),
      },
      {
        label: "Returns to receive",
        icon: PackageCheckIcon,
        attention: true,
        href: "/returns",
        value: count(TABLES.requests, [
          Query.equal("status", "pending"),
          Query.equal("kind", "return"),
        ]),
      }
    )
  }
  if (can(user.roles, "tasks:handle")) {
    work.push(
      {
        label: "Devices to set up",
        icon: WrenchIcon,
        attention: true,
        href: "/tasks",
        value: count(TABLES.requests, [Query.equal("status", "configuring")]),
      },
      {
        label: "Open fault reports",
        icon: ShieldAlertIcon,
        attention: true,
        href: "/tasks",
        value: count(TABLES.requests, [
          Query.equal("status", "pending"),
          Query.equal("kind", "fault"),
        ]),
      }
    )
  }
  if (can(user.roles, "ip:manage")) {
    work.push({
      label: "Free IP addresses",
      icon: NetworkIcon,
      href: "/ip-tracker?status=free",
      value: count(TABLES.ipAddresses, [Query.equal("status", "free")]),
    })
  }
  if (can(user.roles, "system:manage")) {
    work.push({
      label: "Registered users",
      icon: UsersIcon,
      href: "/users",
      value: count(TABLES.profiles),
    })
  }
  if (work.length > 0) sections.push({ title: "Work queue", tiles: work })

  const resolved = await Promise.all(
    sections.map(async (section) => ({
      title: section.title,
      tiles: await Promise.all(
        section.tiles.map(async (t) => ({ ...t, value: await t.value }))
      ),
    }))
  )

  return (
    <>
      {denied && (
        <Alert variant="destructive">
          <AlertDescription>
            Your role doesn&apos;t allow access to that page.
          </AlertDescription>
        </Alert>
      )}
      <PageHeader
        title={`Welcome, ${user.name}`}
        description={`${roleNames(user.roles)} · ${locations[user.locationId] ?? "No location"}`}
      >
        <Link
          href="/my-devices"
          className={buttonVariants({ variant: "outline" })}
        >
          <LaptopIcon aria-hidden />
          My devices
        </Link>
        <Link href="/my-requests?new=1" className={buttonVariants()}>
          <ClipboardListIcon aria-hidden />
          Request a device
        </Link>
      </PageHeader>
      {resolved.map((section) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">{section.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {section.tiles.map((tile) => {
              const alert = tile.attention && tile.value > 0
              return (
                <Link
                  key={tile.label}
                  href={tile.href}
                  className="group focus-visible:outline-none"
                >
                  <Card className="h-full transition-shadow group-hover:shadow-md group-hover:ring-foreground/20 group-focus-visible:ring-2 group-focus-visible:ring-ring">
                    <CardContent className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {tile.label}
                        </p>
                        <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                          {tile.value}
                        </p>
                        <p className="mt-2 flex items-center gap-0.5 text-xs text-link opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                          View
                          <ChevronRightIcon aria-hidden className="size-3" />
                        </p>
                      </div>
                      <span
                        className={
                          alert
                            ? "flex size-9 shrink-0 items-center justify-center bg-warning/10 text-warning"
                            : "flex size-9 shrink-0 items-center justify-center bg-muted text-muted-foreground"
                        }
                      >
                        <tile.icon aria-hidden className="size-4.5" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}

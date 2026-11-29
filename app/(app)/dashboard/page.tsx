import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { PageHeader } from "@/components/page-parts"
import { Alert, AlertDescription } from "@/components/ui/alert"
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

type Tile = { label: string; value: Promise<number>; href: string }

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
          href: "/my-devices",
          value: count(TABLES.assets, [
            Query.equal("assignedUserId", user.id),
            notArchived,
          ]),
        },
        {
          label: "Open requests",
          href: "/my-requests",
          value: count(TABLES.requests, [
            mine,
            open,
            Query.notEqual("kind", "return"),
          ]),
        },
        {
          label: "Returns waiting",
          href: "/my-returns",
          value: count(TABLES.requests, [
            mine,
            open,
            Query.equal("kind", "return"),
          ]),
        },
        {
          label: "Unread notifications",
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
          href: "/inventory",
          value: count(TABLES.assets, [notArchived]),
        },
        {
          label: "Available",
          href: "/inventory?status=available",
          value: count(TABLES.assets, [
            notArchived,
            Query.equal("status", "available"),
          ]),
        },
        {
          label: "Under repair",
          href: "/inventory?status=under_repair",
          value: count(TABLES.assets, [
            notArchived,
            Query.equal("status", "under_repair"),
          ]),
        },
        {
          label: "Missing",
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
        href: "/requests",
        value: count(TABLES.requests, [
          Query.equal("status", "pending"),
          Query.equal("kind", ["new", "replacement"]),
        ]),
      },
      {
        label: "Returns to receive",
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
        href: "/tasks",
        value: count(TABLES.requests, [Query.equal("status", "configuring")]),
      },
      {
        label: "Open fault reports",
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
      href: "/ip-tracker?status=free",
      value: count(TABLES.ipAddresses, [Query.equal("status", "free")]),
    })
  }
  if (can(user.roles, "system:manage")) {
    work.push({
      label: "Registered users",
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
      />
      {resolved.map((section) => (
        <section key={section.title} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{section.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {section.tiles.map((tile) => (
              <Link key={tile.label} href={tile.href}>
                <Card className="h-full hover:bg-muted">
                  <CardContent>
                    <p className="text-2xl font-semibold">{tile.value}</p>
                    <p className="text-xs text-muted-foreground">
                      {tile.label}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

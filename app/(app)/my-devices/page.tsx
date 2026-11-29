import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { CardGrid, DeviceCard } from "@/components/device-card"
import { PageHeader } from "@/components/page-parts"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { listAllRows, type Asset, type DeviceRequest } from "@/lib/appwrite/db"
import { requireUser } from "@/lib/auth/user"
import { OPEN_STATUSES, REQUEST_KINDS, TABLES } from "@/lib/itams"

export const metadata: Metadata = { title: "My Devices" }

export default async function MyDevicesPage() {
  const user = await requireUser()
  const [assets, requests] = await Promise.all([
    listAllRows<Asset>(TABLES.assets, [
      Query.equal("assignedUserId", user.id),
      Query.isNull("archivedAt"),
      Query.orderAsc("assetTag"),
    ]),
    listAllRows<DeviceRequest>(TABLES.requests, [
      Query.equal("userId", user.id),
      Query.equal("status", OPEN_STATUSES),
    ]),
  ])

  return (
    <>
      <PageHeader title="My Devices" description="Devices assigned to you">
        <Link href="/my-requests#new" className={buttonVariants()}>
          Request new device
        </Link>
      </PageHeader>

      {assets.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No devices are assigned to you.
        </p>
      )}
      <CardGrid>
        {assets.map((asset) => {
          const open = requests.filter((r) => r.assetId === asset.$id)
          const href = `/my-devices/${asset.$id}`
          return (
            <DeviceCard
              key={asset.$id}
              asset={asset}
              href={href}
              details={open.map((r) => [
                REQUEST_KINDS[r.kind],
                <Badge key={r.$id} variant="outline">
                  Waiting
                </Badge>,
              ])}
            >
              {!open.some((r) => r.kind === "return") && (
                <Link
                  href={`${href}#return`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Request return
                </Link>
              )}
            </DeviceCard>
          )
        })}
      </CardGrid>
    </>
  )
}

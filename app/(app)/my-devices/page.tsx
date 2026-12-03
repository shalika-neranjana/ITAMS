import { LaptopIcon, PlusIcon, Undo2Icon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { CardGrid, DeviceCard } from "@/components/device-card"
import { EmptyState, PageHeader, StatusBadge } from "@/components/page-parts"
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

  const requestLink = (
    <Link href="/my-requests?new=1" className={buttonVariants()}>
      <PlusIcon aria-hidden />
      Request a device
    </Link>
  )

  return (
    <>
      <PageHeader
        title="My Devices"
        description={`${assets.length} ${assets.length === 1 ? "device is" : "devices are"} assigned to you`}
      >
        {requestLink}
      </PageHeader>

      {assets.length === 0 && (
        <EmptyState
          icon={LaptopIcon}
          title="No devices assigned to you"
          description="Devices the store issues to you appear here."
        >
          {requestLink}
        </EmptyState>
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
                <StatusBadge key={r.$id} tone="warning">
                  Waiting
                </StatusBadge>,
              ])}
            >
              {!open.some((r) => r.kind === "return") && (
                <Link
                  href={`${href}?action=return`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  <Undo2Icon aria-hidden />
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

import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import { assignIp, releaseIp, reserveIp } from "@/app/(app)/ip-tracker/actions"
import { ActionForm } from "@/components/action-form"
import { SelectField } from "@/components/form-field"
import { IpStatusBadge, PageHeader } from "@/components/page-parts"
import { buttonVariants } from "@/components/ui/button"
import {
  getRow,
  listAllRows,
  type Asset,
  type IpAddress,
  type Profile,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { TYPES } from "@/lib/catalog"
import { isOutOfService, TABLES } from "@/lib/itams"

export const metadata: Metadata = { title: "IP address" }

export default async function IpAddressPage({
  params,
}: PageProps<"/ip-tracker/[id]">) {
  await requirePermission("ip:manage")
  const { id } = await params
  const ip = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)
    ? await getRow<IpAddress>(TABLES.ipAddresses, id)
    : null
  if (!ip) notFound()

  const [assets, profiles] = await Promise.all([
    listAllRows<Asset>(TABLES.assets, [Query.orderAsc("assetTag")]),
    listAllRows<Profile>(TABLES.profiles),
  ])
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))
  const label = (asset: Asset) => {
    const holder = asset.assignedUserId && names.get(asset.assignedUserId)
    return `${asset.assetTag}: ${TYPES[asset.type].label}, ${asset.brand} ${asset.model}${holder ? ` (${holder})` : ""}`
  }
  const device = assets.find((a) => a.$id === ip.assetId)

  return (
    <>
      <PageHeader
        title={ip.ip}
        description={`Subnet mask ${ip.subnet} · Gateway ${ip.gateway}`}
      >
        <IpStatusBadge status={ip.status} />
      </PageHeader>

      <div className="flex max-w-lg flex-col gap-4 text-sm">
        {ip.status === "assigned" && (
          <p>
            Assigned to {device ? label(device) : "a device that was removed"}.
          </p>
        )}
        {ip.status === "free" ? (
          <>
            <ActionForm
              key="assign"
              action={assignIp.bind(null, ip.$id)}
              submitLabel="Assign address"
            >
              <SelectField
                label="Device"
                name="assetId"
                options={assets
                  .filter((a) => !a.archivedAt && !isOutOfService(a.status))
                  .map((a): [string, string] => [a.$id, label(a)])}
                placeholder="Choose a device"
                required
              />
            </ActionForm>
            <ActionForm
              key="reserve"
              action={reserveIp.bind(null, ip.$id)}
              submitLabel="Reserve address"
              variant="outline"
            />
          </>
        ) : (
          <ActionForm
            key="release"
            action={releaseIp.bind(null, ip.$id)}
            submitLabel="Mark as free"
            variant="outline"
          />
        )}
        <Link
          href="/ip-tracker"
          className={buttonVariants({
            variant: "link",
            className: "w-fit px-0",
          })}
        >
          Back to IP Tracker
        </Link>
      </div>
    </>
  )
}

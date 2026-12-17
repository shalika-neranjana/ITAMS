import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import { assignIp, releaseIp, reserveIp } from "@/app/(app)/ip-tracker/actions"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { SelectField } from "@/components/form-field"
import { IpStatusBadge, PageHeader } from "@/components/page-parts"
import {
  getRow,
  listAllRows,
  type Asset,
  type IpAddress,
  type Profile,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { TYPES } from "@/lib/catalog"
import { branchOf, isOutOfService, TABLES } from "@/lib/itams"
import { getBranchNames } from "@/lib/lookups"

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

  const [assets, profiles, branches] = await Promise.all([
    listAllRows<Asset>(TABLES.assets, [Query.orderAsc("assetTag")]),
    listAllRows<Profile>(TABLES.profiles),
    getBranchNames(),
  ])
  const branch = branchOf(ip.ip)
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))
  const label = (asset: Asset) => {
    const holder = asset.assignedUserId && names.get(asset.assignedUserId)
    return `${asset.assetTag}: ${TYPES[asset.type].label}, ${asset.brand} ${asset.model}${holder ? ` (${holder})` : ""}`
  }
  const device = assets.find((a) => a.$id === ip.assetId)

  return (
    <>
      <PageHeader
        back={{ href: "/ip-tracker", label: "IP Management" }}
        title={ip.ip}
        description={[
          branch && `Branch: ${branches[branch] ?? branch}`,
          `Subnet mask ${ip.subnet}`,
          `Gateway ${ip.gateway}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        <IpStatusBadge status={ip.status} />
      </PageHeader>

      <Section
        title={ip.status === "free" ? "Assign or reserve" : "Release"}
        className="max-w-xl"
      >
        {ip.status === "assigned" && (
          <p>
            Assigned to{" "}
            {device ? (
              <Link
                href={`/inventory/${device.$id}`}
                className="text-link hover:underline"
              >
                {label(device)}
              </Link>
            ) : (
              "a device that was removed"
            )}
            .
          </p>
        )}
        {ip.status === "reserved" && (
          <p className="text-muted-foreground">
            Reserved: kept back from being assigned.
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
                  .filter((a) => !branch || a.locationId === branch)
                  .map((a): [string, string] => [a.$id, label(a)])}
                groups={
                  branch
                    ? [
                        {
                          label: "Other locations",
                          options: assets
                            .filter(
                              (a) =>
                                !a.archivedAt &&
                                !isOutOfService(a.status) &&
                                a.locationId !== branch
                            )
                            .map((a): [string, string] => [a.$id, label(a)]),
                        },
                      ]
                    : undefined
                }
                placeholder="Choose a device"
                required
              />
            </ActionForm>
            <ActionForm
              key="reserve"
              action={reserveIp.bind(null, ip.$id)}
              submitLabel="Reserve address"
              successMessage={`${ip.ip} reserved.`}
              variant="outline"
              className="border-t pt-4"
            />
          </>
        ) : (
          <ActionForm
            key="release"
            action={releaseIp.bind(null, ip.$id)}
            submitLabel="Mark as free"
            successMessage={`${ip.ip} is free.`}
            variant="outline"
            confirm={{
              title: `Mark ${ip.ip} as free?`,
              description:
                ip.status === "assigned"
                  ? "It is removed from its device and can be given to another."
                  : "It can then be assigned to a device.",
            }}
          />
        )}
      </Section>
    </>
  )
}

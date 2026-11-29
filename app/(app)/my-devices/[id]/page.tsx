import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import { requestForDevice } from "@/app/(app)/my-requests/actions"
import { ActionForm } from "@/components/action-form"
import { DetailList, Section } from "@/components/data-display"
import { HealthBadge } from "@/components/device-card"
import { TextAreaField } from "@/components/form-field"
import { PageHeader } from "@/components/page-parts"
import { getRow, listRows, type Asset, type IpAddress } from "@/lib/appwrite/db"
import { requireUser } from "@/lib/auth/user"
import { specEntries, TYPES } from "@/lib/catalog"
import { formatDate } from "@/lib/format"
import { isRowId } from "@/lib/forms"
import { ASSET_CONDITIONS, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"
import { openRequestsFor } from "@/lib/requests"

export const metadata: Metadata = { title: "My device" }

const ACTIONS = [
  {
    kind: "fault",
    title: "Report a fault",
    label: "What is wrong?",
    button: "Report fault",
  },
  {
    kind: "replacement",
    title: "Request a replacement",
    label: "Why does it need replacing?",
    button: "Request replacement",
  },
  {
    kind: "return",
    title: "Return to the store",
    label: "Why are you returning it?",
    button: "Request return",
  },
] as const

export default async function MyDevicePage({
  params,
}: PageProps<"/my-devices/[id]">) {
  const user = await requireUser()
  const { id } = await params
  const asset = isRowId(id) ? await getRow<Asset>(TABLES.assets, id) : null
  // Only the holder sees a device here.
  if (!asset || asset.assignedUserId !== user.id) notFound()

  const [ips, open, locations] = await Promise.all([
    listRows<IpAddress>(TABLES.ipAddresses, [Query.equal("assetId", id)]),
    openRequestsFor(id),
    getLocations(),
  ])

  return (
    <>
      <PageHeader
        back={{ href: "/my-devices", label: "My Devices" }}
        title={`${TYPES[asset.type].label} · ${asset.assetTag}`}
        description={`${asset.brand} ${asset.model}`}
      >
        <HealthBadge asset={asset} />
      </PageHeader>

      <div className="max-w-3xl">
        <Section title="Details">
          <DetailList
            items={[
              ["Serial number", asset.serialNo || "—"],
              ...specEntries(asset.type, asset.specs),
              ["IP address", ips.rows.map((r) => r.ip).join(", ") || "—"],
              [
                "Condition",
                asset.condition ? ASSET_CONDITIONS[asset.condition] : "—",
              ],
              ["Location", locations[asset.locationId] ?? "—"],
              ["Warranty expiry", formatDate(asset.warrantyEnd)],
            ]}
          />
        </Section>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-3">
        {ACTIONS.map((action) => (
          <div key={action.kind} id={action.kind}>
            <Section title={action.title}>
              {open.some((r) => r.kind === action.kind) ? (
                <p className="text-muted-foreground">
                  Sent. You&apos;ll be notified when it is handled.
                </p>
              ) : (
                <ActionForm
                  action={requestForDevice.bind(null, action.kind, asset.$id)}
                  submitLabel={action.button}
                  variant="outline"
                  resetOnSuccess
                >
                  <TextAreaField
                    label={action.label}
                    // Distinct IDs for the three forms.
                    id={`reason-${action.kind}`}
                    name="reason"
                    maxLength={1000}
                    required
                  />
                </ActionForm>
              )}
            </Section>
          </div>
        ))}
      </div>
    </>
  )
}

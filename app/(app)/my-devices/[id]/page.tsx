import {
  ArrowLeftRightIcon,
  CircleAlertIcon,
  ClockIcon,
  Undo2Icon,
} from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import { requestForDevice } from "@/app/(app)/my-requests/actions"
import { ActionForm } from "@/components/action-form"
import { DetailList, Section } from "@/components/data-display"
import { HealthBadge } from "@/components/device-card"
import { FormDialog } from "@/components/form-dialog"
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
    sent: "Fault reported.",
    Icon: CircleAlertIcon,
  },
  {
    kind: "replacement",
    title: "Request a replacement",
    label: "Why does it need replacing?",
    button: "Request replacement",
    sent: "Replacement requested.",
    Icon: ArrowLeftRightIcon,
  },
  {
    kind: "return",
    title: "Return to the store",
    label: "Why are you returning it?",
    button: "Request return",
    sent: "Return requested.",
    Icon: Undo2Icon,
  },
] as const

export default async function MyDevicePage({
  params,
  searchParams,
}: PageProps<"/my-devices/[id]">) {
  const user = await requireUser()
  const { id } = await params
  const { action: wanted } = await searchParams
  const asset = isRowId(id) ? await getRow<Asset>(TABLES.assets, id) : null
  // Only the holder sees a device here.
  if (!asset || asset.assignedUserId !== user.id) notFound()

  const [ips, open, locations] = await Promise.all([
    listRows<IpAddress>(TABLES.ipAddresses, [Query.equal("assetId", id)]),
    openRequestsFor(id),
    getLocations(),
  ])
  const waiting = ACTIONS.filter((a) => open.some((r) => r.kind === a.kind))

  return (
    <>
      <PageHeader
        back={{ href: "/my-devices", label: "My Devices" }}
        title={`${TYPES[asset.type].label} · ${asset.assetTag}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {asset.brand} {asset.model}
            <HealthBadge asset={asset} />
          </span>
        }
      >
        {ACTIONS.filter((a) => !waiting.includes(a)).map((action, index) => (
          <FormDialog
            key={action.kind}
            label={action.button}
            icon={<action.Icon aria-hidden />}
            variant={index === 0 ? "default" : "outline"}
            title={action.title}
            description={`${asset.assetTag} · ${asset.brand} ${asset.model}`}
            defaultOpen={wanted === action.kind}
          >
            <ActionForm
              action={requestForDevice.bind(null, action.kind, asset.$id)}
              submitLabel={action.button}
              successMessage={`${action.sent} You'll be notified when it is handled.`}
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
          </FormDialog>
        ))}
      </PageHeader>

      {waiting.length > 0 && (
        <ul className="flex flex-col gap-2">
          {waiting.map((action) => (
            <li
              key={action.kind}
              className="flex items-center gap-2 border border-warning/30 bg-warning/5 p-3 text-xs"
            >
              <ClockIcon aria-hidden className="size-4 text-warning" />
              <span>
                <strong className="font-semibold">{action.title}</strong>: sent.
                You&apos;ll be notified when it is handled.
              </span>
            </li>
          ))}
        </ul>
      )}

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
    </>
  )
}

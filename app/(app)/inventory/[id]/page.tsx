import { ArchiveIcon, PencilIcon, UndoIcon, UserPlusIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import {
  archiveAsset,
  assignAsset,
  restoreAsset,
  returnAsset,
  updateAsset,
} from "@/app/(app)/inventory/actions"
import { AssetFields } from "@/app/(app)/inventory/asset-fields"
import { Attachments } from "@/app/(app)/inventory/[id]/attachments"
import { Connections } from "@/app/(app)/inventory/[id]/connections"
import { Network } from "@/app/(app)/inventory/[id]/network"
import { ActionForm } from "@/components/action-form"
import { DataTable, DetailList, Section } from "@/components/data-display"
import { FormDialog, FormSheet } from "@/components/form-dialog"
import { CheckboxField, SelectField } from "@/components/form-field"
import {
  AssetStatusBadge,
  PageHeader,
  StatusBadge,
} from "@/components/page-parts"
import {
  getRow,
  listAllRows,
  listRows,
  type Asset,
  type AssetAssignment,
  type IpAddress,
  type Profile,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { categoryLabel, specEntries, TYPES } from "@/lib/catalog"
import { formatDate, formatMoney } from "@/lib/format"
import { isRowId } from "@/lib/forms"
import { ASSET_CONDITIONS, can, canBeAssigned, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"

export const metadata: Metadata = { title: "Asset" }

export default async function AssetPage({
  params,
}: PageProps<"/inventory/[id]">) {
  const user = await requirePermission("assets:view")
  const { id } = await params
  const asset = isRowId(id) ? await getRow<Asset>(TABLES.assets, id) : null
  if (!asset) notFound()

  const [profiles, history, ips, locations] = await Promise.all([
    listAllRows<Profile>(TABLES.profiles, [Query.orderAsc("name")]),
    listRows<AssetAssignment>(TABLES.assetAssignments, [
      Query.equal("assetId", id),
      Query.orderDesc("assignedAt"),
      Query.limit(100),
    ]),
    listRows<IpAddress>(TABLES.ipAddresses, [Query.equal("assetId", id)]),
    getLocations(),
  ])
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))
  const archived = Boolean(asset.archivedAt)
  const editable = can(user.roles, "assets:edit") && !archived
  const issues = can(user.roles, "assets:issue") && !archived
  const holder = asset.assignedUserId
    ? (names.get(asset.assignedUserId) ?? "an unknown user")
    : null

  const details: [string, React.ReactNode][] = [
    [
      "Asset ID",
      <span key="id" className="font-mono">
        {asset.$id}
      </span>,
    ],
    ["Category", categoryLabel(asset.type)],
    ["Type", TYPES[asset.type].label],
    ["Brand", asset.brand],
    ["Model", asset.model],
    ["Serial number", asset.serialNo || "—"],
    ...specEntries(asset.type, asset.specs),
    ["IP address", ips.rows.map((r) => r.ip).join(", ") || "—"],
    ["Condition", asset.condition ? ASSET_CONDITIONS[asset.condition] : "—"],
    ["Location", locations[asset.locationId] ?? "—"],
    ["Assigned user", holder ?? "—"],
    ["Supplier", asset.supplier || "—"],
    ["Purchase date", formatDate(asset.purchaseDate)],
    ["Purchase price", formatMoney(asset.purchasePrice)],
    ["Warranty expiry", formatDate(asset.warrantyEnd)],
    ["Remarks", asset.remarks || "—"],
  ]

  return (
    <>
      <PageHeader
        back={{ href: "/inventory", label: "Inventory" }}
        title={asset.assetTag}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {TYPES[asset.type].label} · {asset.brand} {asset.model}
            {archived && <StatusBadge tone="secondary">Archived</StatusBadge>}
            <AssetStatusBadge status={asset.status} />
          </span>
        }
      >
        {editable && (
          <FormSheet
            label="Edit"
            icon={<PencilIcon aria-hidden />}
            variant="outline"
            title={`Edit ${asset.assetTag}`}
            description="Changes are recorded in the audit log."
          >
            <ActionForm
              // Remounts when assigning or connecting changes the saved values.
              key={`${asset.status}-${asset.assignedUserId}-${asset.locationId}`}
              action={updateAsset.bind(null, asset.$id)}
              submitLabel="Save changes"
            >
              <AssetFields asset={asset} />
            </ActionForm>
          </FormSheet>
        )}
        {can(user.roles, "assets:edit") && (
          <ActionForm
            key={archived ? "restore" : "archive"}
            action={(archived ? restoreAsset : archiveAsset).bind(
              null,
              asset.$id
            )}
            submitLabel={archived ? "Restore" : "Archive"}
            successMessage={archived ? "Asset restored." : "Asset archived."}
            variant={archived ? "outline" : "destructive"}
            confirm={
              archived
                ? {
                    title: `Restore ${asset.assetTag}?`,
                    description: "It returns to the inventory.",
                  }
                : {
                    title: `Archive ${asset.assetTag}?`,
                    description:
                      "Hides the asset and frees its IP addresses and connections. Its history is kept, and it can be restored later.",
                  }
            }
          />
        )}
      </PageHeader>

      {archived && (
        <p className="flex items-center gap-2 border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
          <ArchiveIcon aria-hidden className="size-4 shrink-0" />
          This asset is archived and hidden from the inventory. Its history is
          kept.
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Section title="Details">
            <DetailList items={details} />
          </Section>

          {can(user.roles, "ip:manage") && (
            <Network asset={asset} addresses={ips.rows} />
          )}

          <Connections asset={asset} editable={editable} />

          <Attachments assetId={asset.$id} editable={editable} />

          <Section title="Assignment history">
            <DataTable
              columns={["User", "Assigned by", "From", "Returned"]}
              empty="This asset has never been assigned."
              rows={history.rows.map((entry) => ({
                key: entry.$id,
                cells: [
                  names.get(entry.userId) ?? "Unknown",
                  names.get(entry.assignedBy) ?? "Unknown",
                  formatDate(entry.assignedAt),
                  formatDate(entry.returnedAt),
                ],
              }))}
            />
          </Section>
        </div>

        {/* The assignment stays in view beside the details on wide screens. */}
        <div className="order-first flex flex-col gap-4 lg:sticky lg:top-20 lg:order-none">
          <Section title="Assignment">
            <p>
              {holder ? (
                <>
                  Assigned to{" "}
                  <strong className="font-semibold">{holder}</strong>.
                </>
              ) : (
                "Not assigned to anyone."
              )}
            </p>
            {asset.requestId && (
              <p className="text-muted-foreground">
                Reserved for a device request.
              </p>
            )}
            {issues && !asset.assignedUserId && !canBeAssigned(asset) && (
              <p className="text-muted-foreground">
                Only available or reserved assets can be assigned.
              </p>
            )}
            {issues && (asset.assignedUserId || canBeAssigned(asset)) && (
              <div className="flex flex-wrap gap-2">
                {asset.assignedUserId && (
                  <FormDialog
                    label="Return to store"
                    icon={<UndoIcon aria-hidden />}
                    variant="outline"
                    title={`Return ${asset.assetTag} to the store?`}
                    description={
                      holder
                        ? `It will no longer be assigned to ${holder}.`
                        : undefined
                    }
                  >
                    <ActionForm
                      key="return"
                      action={returnAsset.bind(null, asset.$id)}
                      submitLabel="Return to store"
                      successMessage="Returned to the store."
                    >
                      <CheckboxField
                        label="Also return equipment connected to it"
                        name="includeConnected"
                        id="return-connected"
                        defaultChecked
                      />
                    </ActionForm>
                  </FormDialog>
                )}
                {canBeAssigned(asset) && (
                  <FormDialog
                    label="Assign"
                    icon={<UserPlusIcon aria-hidden />}
                    title={`Assign ${asset.assetTag}`}
                  >
                    <ActionForm
                      key="assign"
                      action={assignAsset.bind(null, asset.$id)}
                      submitLabel="Assign"
                      successMessage="Asset assigned."
                    >
                      <SelectField
                        label="Assign to"
                        name="userId"
                        options={profiles.map((p): [string, string] => [
                          p.$id,
                          `${p.name} (${p.email})`,
                        ])}
                        placeholder="Choose a user"
                        required
                      />
                      <CheckboxField
                        label="Also assign equipment connected to it"
                        name="includeConnected"
                        id="assign-connected"
                        defaultChecked
                      />
                    </ActionForm>
                  </FormDialog>
                )}
              </div>
            )}
          </Section>
        </div>
      </div>
    </>
  )
}

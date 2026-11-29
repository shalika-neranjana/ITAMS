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
import { CheckboxField, SelectField } from "@/components/form-field"
import { AssetStatusBadge, PageHeader } from "@/components/page-parts"
import { Badge } from "@/components/ui/badge"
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
        back={{ href: "/inventory", label: "inventory" }}
        title={asset.assetTag}
        description={`${TYPES[asset.type].label} · ${asset.brand} ${asset.model}`}
      >
        <div className="flex gap-2">
          {archived && <Badge variant="destructive">Archived</Badge>}
          <AssetStatusBadge status={asset.status} />
        </div>
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Section title="Details">
          <DetailList items={details} />
        </Section>

        <Section title="Assignment">
          <p>{holder ? `Assigned to ${holder}.` : "Not assigned to anyone."}</p>
          {asset.requestId && (
            <p className="text-muted-foreground">
              Reserved for a device request.
            </p>
          )}
          {issues && asset.assignedUserId && (
            <ActionForm
              key="return"
              action={returnAsset.bind(null, asset.$id)}
              submitLabel="Return to store"
              variant="outline"
            >
              <CheckboxField
                label="Also return equipment connected to it"
                name="includeConnected"
                defaultChecked
              />
            </ActionForm>
          )}
          {issues && canBeAssigned(asset) && (
            <ActionForm
              key="assign"
              action={assignAsset.bind(null, asset.$id)}
              submitLabel="Assign"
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
                defaultChecked
              />
            </ActionForm>
          )}
          {issues && !asset.assignedUserId && !canBeAssigned(asset) && (
            <p className="text-muted-foreground">
              Only available or reserved assets can be assigned.
            </p>
          )}
        </Section>
      </div>

      {can(user.roles, "ip:manage") && (
        <Network asset={asset} addresses={ips.rows} />
      )}

      <Connections asset={asset} editable={editable} />

      <Attachments assetId={asset.$id} editable={editable} />

      {editable && (
        <Section title="Edit asset">
          <ActionForm
            // Remounts when assigning or connecting changes the saved values.
            key={`${asset.status}-${asset.assignedUserId}-${asset.locationId}`}
            action={updateAsset.bind(null, asset.$id)}
            submitLabel="Save changes"
            className="max-w-2xl"
          >
            <AssetFields asset={asset} />
          </ActionForm>
        </Section>
      )}

      {can(user.roles, "assets:edit") && (
        <Section title={archived ? "Archived asset" : "Archive asset"}>
          <p className="text-muted-foreground">
            {archived
              ? "This asset is hidden from the inventory. Its history is kept."
              : "Hides the asset and frees its IP addresses and connections. Its history is kept."}
          </p>
          <ActionForm
            key={archived ? "restore" : "archive"}
            action={(archived ? restoreAsset : archiveAsset).bind(
              null,
              asset.$id
            )}
            submitLabel={archived ? "Restore asset" : "Archive asset"}
            variant={archived ? "outline" : "destructive"}
            className="w-fit"
          />
        </Section>
      )}

      <h2 className="text-sm font-semibold">Assignment history</h2>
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
    </>
  )
}

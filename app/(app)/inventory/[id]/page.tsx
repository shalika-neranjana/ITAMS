import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import {
  assignAsset,
  returnAsset,
  updateAsset,
} from "@/app/(app)/inventory/actions"
import { AssetFields } from "@/app/(app)/inventory/asset-fields"
import { ActionForm } from "@/components/action-form"
import { SelectField } from "@/components/form-field"
import { AssetStatusBadge, PageHeader } from "@/components/page-parts"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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
import { ASSET_TYPES, can, LOCATIONS, TABLES } from "@/lib/itams"

export const metadata: Metadata = { title: "Asset" }

const day = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Colombo",
})
const formatDate = (value: string | null) =>
  value ? day.format(new Date(value)) : "—"

export default async function AssetPage({
  params,
}: PageProps<"/inventory/[id]">) {
  const user = await requirePermission("inventory:view")
  const { id } = await params
  const asset = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id)
    ? await getRow<Asset>(TABLES.assets, id)
    : null
  if (!asset) notFound()

  const [profiles, history, ips] = await Promise.all([
    listAllRows<Profile>(TABLES.profiles, [Query.orderAsc("name")]),
    listRows<AssetAssignment>(TABLES.assetAssignments, [
      Query.equal("assetId", id),
      Query.orderDesc("assignedAt"),
      Query.limit(100),
    ]),
    listRows<IpAddress>(TABLES.ipAddresses, [Query.equal("assetId", id)]),
  ])
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))
  const editable = can(user.role, "inventory:edit")

  const details: [string, string][] = [
    ["Type", ASSET_TYPES[asset.type]],
    ["Brand", asset.brand],
    ["Model", asset.model],
    ["Serial number", asset.serialNo],
    ["Location", LOCATIONS[asset.locationId as keyof typeof LOCATIONS]],
    ["Purchase date", formatDate(asset.purchaseDate)],
    ["Warranty end", formatDate(asset.warrantyEnd)],
  ]

  return (
    <>
      <PageHeader
        title={asset.assetTag}
        description={`IP address: ${ips.rows.map((r) => r.ip).join(", ") || "none"}`}
      >
        <AssetStatusBadge status={asset.status} />
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Details</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {editable ? (
              <ActionForm
                // Remounts after assign or return, which change the fields shown.
                key={asset.status}
                action={updateAsset.bind(null, asset.$id)}
                submitLabel="Save changes"
              >
                <AssetFields asset={asset} />
              </ActionForm>
            ) : (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {details.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Assignment</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p>
              {asset.assignedUserId
                ? `Assigned to ${names.get(asset.assignedUserId) ?? "an unknown user"}.`
                : "Not assigned to anyone."}
            </p>
            {editable && asset.status === "assigned" && (
              <ActionForm
                key="return"
                action={returnAsset.bind(null, asset.$id)}
                submitLabel="Return to store"
                variant="outline"
              />
            )}
            {editable && asset.status === "in_store" && (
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
              </ActionForm>
            )}
          </CardContent>
        </Card>
      </div>

      <h2 className="text-sm font-semibold">Assignment history</h2>
      <div className="border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Assigned by</TableHead>
              <TableHead>From</TableHead>
              <TableHead>Returned</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.rows.map((entry) => (
              <TableRow key={entry.$id}>
                <TableCell>{names.get(entry.userId) ?? "Unknown"}</TableCell>
                <TableCell>
                  {names.get(entry.assignedBy) ?? "Unknown"}
                </TableCell>
                <TableCell>{formatDate(entry.assignedAt)}</TableCell>
                <TableCell>{formatDate(entry.returnedAt)}</TableCell>
              </TableRow>
            ))}
            {history.rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="py-6 text-center text-muted-foreground"
                >
                  This asset has never been assigned.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

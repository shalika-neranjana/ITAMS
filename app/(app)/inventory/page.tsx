import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { SelectField } from "@/components/form-field"
import {
  AssetStatusBadge,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  listAllRows,
  listRows,
  type Asset,
  type Profile,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import {
  ASSET_STATUSES,
  ASSET_TYPES,
  can,
  LOCATIONS,
  TABLES,
} from "@/lib/itams"

export const metadata: Metadata = { title: "Inventory" }

export default async function InventoryPage({
  searchParams,
}: PageProps<"/inventory">) {
  const user = await requirePermission("inventory:view")
  const search = await searchParams
  const page = pageNumber(search.page)
  const profiles = await listAllRows<Profile>(TABLES.profiles, [
    Query.orderAsc("name"),
  ])
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))

  // Only accept filter values that exist.
  const allowed = {
    type: (v: string) => Object.hasOwn(ASSET_TYPES, v),
    status: (v: string) => Object.hasOwn(ASSET_STATUSES, v),
    locationId: (v: string) => Object.hasOwn(LOCATIONS, v),
    assignedUserId: (v: string) => names.has(v),
  }
  const filters: Record<string, string> = {}
  for (const [key, isValid] of Object.entries(allowed)) {
    const value = search[key]
    if (typeof value === "string" && isValid(value)) filters[key] = value
  }

  const { rows, total } = await listRows<Asset>(TABLES.assets, [
    ...Object.entries(filters).map(([key, value]) => Query.equal(key, value)),
    Query.orderAsc("assetTag"),
    Query.limit(PAGE_SIZE),
    Query.offset((page - 1) * PAGE_SIZE),
  ])

  return (
    <>
      <PageHeader
        title="Inventory"
        description={`${total} ${total === 1 ? "asset" : "assets"}`}
      >
        {can(user.role, "inventory:edit") && (
          <Link href="/inventory/new" className={buttonVariants()}>
            Add asset
          </Link>
        )}
      </PageHeader>

      {/* Remounts when the filters change, so the selects show them. */}
      <form
        key={JSON.stringify(filters)}
        className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <SelectField
          label="Type"
          name="type"
          options={ASSET_TYPES}
          placeholder="All types"
          defaultValue={filters.type ?? ""}
        />
        <SelectField
          label="Status"
          name="status"
          options={ASSET_STATUSES}
          placeholder="All statuses"
          defaultValue={filters.status ?? ""}
        />
        <SelectField
          label="Location"
          name="locationId"
          options={LOCATIONS}
          placeholder="All locations"
          defaultValue={filters.locationId ?? ""}
        />
        <SelectField
          label="Assigned user"
          name="assignedUserId"
          options={profiles.map((p): [string, string] => [p.$id, p.name])}
          placeholder="Anyone"
          defaultValue={filters.assignedUserId ?? ""}
        />
        <div className="flex gap-2">
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          <Link
            href="/inventory"
            className={buttonVariants({ variant: "ghost" })}
          >
            Clear
          </Link>
        </div>
      </form>

      <div className="border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asset tag</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Brand and model</TableHead>
              <TableHead>Serial number</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Assigned to</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((asset) => (
              <TableRow key={asset.$id}>
                <TableCell>
                  <Link
                    href={`/inventory/${asset.$id}`}
                    className="font-medium text-link underline"
                  >
                    {asset.assetTag}
                  </Link>
                </TableCell>
                <TableCell>{ASSET_TYPES[asset.type]}</TableCell>
                <TableCell>
                  {asset.brand} {asset.model}
                </TableCell>
                <TableCell>{asset.serialNo}</TableCell>
                <TableCell>
                  <AssetStatusBadge status={asset.status} />
                </TableCell>
                <TableCell>
                  {LOCATIONS[asset.locationId as keyof typeof LOCATIONS]}
                </TableCell>
                <TableCell>
                  {(asset.assignedUserId && names.get(asset.assignedUserId)) ||
                    "—"}
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  No assets found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        path="/inventory"
        params={filters}
        page={page}
        total={total}
      />
    </>
  )
}

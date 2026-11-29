import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { CardGrid, DeviceCard } from "@/components/device-card"
import { SelectField, TextField } from "@/components/form-field"
import { InventoryTabs } from "@/components/inventory-tabs"
import {
  AssetStatusBadge,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { Button, buttonVariants } from "@/components/ui/button"
import { listRows, type Asset } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { CATEGORIES, typeGroups, TYPES, typeKeys } from "@/lib/catalog"
import { ASSET_CONDITIONS, ASSET_STATUSES, can, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"
import { getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "Inventory" }

export default async function InventoryPage({
  searchParams,
}: PageProps<"/inventory">) {
  const user = await requirePermission("assets:view")
  const search = await searchParams
  const page = pageNumber(search.page)
  const [{ profiles, names }, locations] = await Promise.all([
    getPeople(),
    getLocations(),
  ])

  // Only accept filter values that exist.
  const allowed = {
    type: (v: string) => Object.hasOwn(TYPES, v),
    condition: (v: string) => Object.hasOwn(ASSET_CONDITIONS, v),
    status: (v: string) => Object.hasOwn(ASSET_STATUSES, v),
    locationId: (v: string) => Object.hasOwn(locations, v),
    assignedUserId: (v: string) => names.has(v),
  }
  const filters: Record<string, string> = {}
  for (const [key, isValid] of Object.entries(allowed)) {
    const value = search[key]
    if (typeof value === "string" && isValid(value)) filters[key] = value
  }

  // A category is every type in it, unless one type is already chosen.
  const category =
    typeof search.category === "string" &&
    Object.hasOwn(CATEGORIES, search.category)
      ? (search.category as keyof typeof CATEGORIES)
      : undefined
  const categoryTypes =
    category && !filters.type
      ? typeKeys("individual").filter((t) => TYPES[t].category === category)
      : []

  const text = typeof search.q === "string" ? search.q.trim().slice(0, 64) : ""
  const archived = search.archived === "1"

  const { rows, total } = await listRows<Asset>(TABLES.assets, [
    ...Object.entries(filters).map(([key, value]) => Query.equal(key, value)),
    // A category with no individually tracked types matches nothing.
    ...(category && !filters.type
      ? [Query.equal("type", categoryTypes.length ? categoryTypes : ["none"])]
      : []),
    ...(text
      ? [
          Query.or([
            Query.contains("assetTag", text),
            Query.contains("brand", text),
            Query.contains("model", text),
            Query.contains("serialNo", text),
          ]),
        ]
      : []),
    archived ? Query.isNotNull("archivedAt") : Query.isNull("archivedAt"),
    Query.orderAsc("assetTag"),
    Query.limit(PAGE_SIZE),
    Query.offset((page - 1) * PAGE_SIZE),
  ])

  const params = {
    ...filters,
    ...(category ? { category } : {}),
    ...(text ? { q: text } : {}),
    ...(archived ? { archived: "1" } : {}),
  }

  return (
    <>
      <PageHeader
        title={can(user.roles, "assets:edit") ? "Asset Inventory" : "Inventory"}
        description={`${total} ${archived ? "archived " : ""}${total === 1 ? "device" : "devices"}`}
      >
        {can(user.roles, "assets:edit") && (
          <Link href="/inventory/new" className={buttonVariants()}>
            Add device
          </Link>
        )}
      </PageHeader>

      <InventoryTabs active="devices" />

      {/* Remounts when the filters change, so the fields show them. */}
      <form
        key={JSON.stringify(params)}
        className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <TextField
          label="Search"
          name="q"
          type="search"
          maxLength={64}
          placeholder="Tag, brand, model or serial"
          defaultValue={text}
        />
        <SelectField
          label="Category"
          name="category"
          options={Object.entries(CATEGORIES).map(
            ([key, c]): [string, string] => [key, c.label]
          )}
          placeholder="All categories"
          defaultValue={category ?? ""}
        />
        <SelectField
          label="Type"
          name="type"
          groups={typeGroups("individual")}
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
          label="Condition"
          name="condition"
          options={ASSET_CONDITIONS}
          placeholder="All conditions"
          defaultValue={filters.condition ?? ""}
        />
        <SelectField
          label="Location"
          name="locationId"
          options={locations}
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
        <SelectField
          label="Records"
          name="archived"
          options={{ "1": "Archived" }}
          placeholder="Current"
          defaultValue={archived ? "1" : ""}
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

      {rows.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No devices found.
        </p>
      )}
      <CardGrid>
        {rows.map((asset) => (
          <DeviceCard
            key={asset.$id}
            asset={asset}
            href={`/inventory/${asset.$id}`}
            badge={<AssetStatusBadge status={asset.status} />}
            details={[
              [
                "Condition",
                asset.condition ? ASSET_CONDITIONS[asset.condition] : "—",
              ],
              ["Location", locations[asset.locationId] ?? "—"],
              [
                "User",
                (asset.assignedUserId && names.get(asset.assignedUserId)) ||
                  "—",
              ],
            ]}
          />
        ))}
      </CardGrid>
      <Pagination path="/inventory" params={params} page={page} total={total} />
    </>
  )
}

import { BoxesIcon, PlusIcon, SearchXIcon } from "lucide-react"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import Link from "next/link"
import { Query } from "node-appwrite"

import { DataTable } from "@/components/data-display"
import { CardGrid, DeviceCard, DeviceIcon } from "@/components/device-card"
import { SelectField } from "@/components/form-field"
import { InventoryTabs } from "@/components/inventory-tabs"
import { FilterBar, ViewToggle } from "@/components/list-controls"
import {
  AssetStatusBadge,
  EmptyState,
  FilterChips,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { buttonVariants } from "@/components/ui/button"
import { listRows, type Asset } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { CATEGORIES, typeGroups, TYPES, typeKeys } from "@/lib/catalog"
import { ASSET_CONDITIONS, ASSET_STATUSES, can, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"
import { viewCookie, type View } from "@/lib/preferences"
import { getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "Inventory" }

const SORTS = {
  tag: { label: "Asset tag (A–Z)", query: () => Query.orderAsc("assetTag") },
  "tag-desc": {
    label: "Asset tag (Z–A)",
    query: () => Query.orderDesc("assetTag"),
  },
  newest: {
    label: "Newest first",
    query: () => Query.orderDesc("$createdAt"),
  },
  oldest: { label: "Oldest first", query: () => Query.orderAsc("$createdAt") },
  type: { label: "Type", query: () => Query.orderAsc("type") },
}

export default async function InventoryPage({
  searchParams,
}: PageProps<"/inventory">) {
  const user = await requirePermission("assets:view")
  const search = await searchParams
  const page = pageNumber(search.page)
  const [{ profiles, names }, locations, jar] = await Promise.all([
    getPeople(),
    getLocations(),
    cookies(),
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
  const sort =
    typeof search.sort === "string" && Object.hasOwn(SORTS, search.sort)
      ? (search.sort as keyof typeof SORTS)
      : "tag"
  // The view in the address wins, then the one last chosen.
  const chosen =
    typeof search.view === "string"
      ? search.view
      : jar.get(viewCookie("inventory"))?.value
  const view: View = chosen === "table" ? "table" : "cards"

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
    SORTS[sort].query(),
    ...(sort === "type" ? [Query.orderAsc("assetTag")] : []),
    Query.limit(PAGE_SIZE),
    Query.offset((page - 1) * PAGE_SIZE),
  ])

  const params: Record<string, string> = {
    ...filters,
    ...(category ? { category } : {}),
    ...(text ? { q: text } : {}),
    ...(archived ? { archived: "1" } : {}),
    ...(sort !== "tag" ? { sort } : {}),
    ...(typeof search.view === "string" ? { view } : {}),
  }
  const filtered = Object.keys(params).some(
    (key) => key !== "sort" && key !== "view"
  )
  const moreCount =
    ["condition", "locationId", "assignedUserId"].filter((key) => filters[key])
      .length + (archived ? 1 : 0)
  const canEdit = can(user.roles, "assets:edit")
  const userName = (id: string | null) => (id && names.get(id)) || "—"

  return (
    <>
      <PageHeader
        title={canEdit ? "Asset Inventory" : "Inventory"}
        description={`${total} ${archived ? "archived " : ""}${total === 1 ? "device" : "devices"}${filtered ? " found" : ""}`}
      >
        <ViewToggle list="inventory" view={view} />
        {canEdit && (
          <Link href="/inventory/new" className={buttonVariants()}>
            <PlusIcon aria-hidden />
            Add device
          </Link>
        )}
      </PageHeader>

      <InventoryTabs active="devices" />

      {/* Remounts when the filters change, so the fields show them. */}
      <FilterBar
        key={JSON.stringify(params)}
        search={{
          placeholder: "Search tag, brand, model or serial",
          defaultValue: text,
          label: "Search devices",
        }}
        keep={typeof search.view === "string" ? { view } : {}}
        moreCount={moreCount}
        more={
          <>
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
          </>
        }
      >
        <SelectField
          label="Category"
          name="category"
          className="w-full sm:w-40 [&_label]:sr-only"
          options={Object.entries(CATEGORIES).map(
            ([key, c]): [string, string] => [key, c.label]
          )}
          placeholder="All categories"
          defaultValue={category ?? ""}
        />
        <SelectField
          label="Type"
          name="type"
          className="w-full sm:w-40 [&_label]:sr-only"
          groups={typeGroups("individual")}
          placeholder="All types"
          defaultValue={filters.type ?? ""}
        />
        <SelectField
          label="Status"
          name="status"
          className="w-full sm:w-36 [&_label]:sr-only"
          options={ASSET_STATUSES}
          placeholder="All statuses"
          defaultValue={filters.status ?? ""}
        />
        <SelectField
          label="Sort by"
          name="sort"
          className="w-full sm:w-44 [&_label]:sr-only"
          options={Object.entries(SORTS).map(
            ([key, value]): [string, string] => [key, `Sort: ${value.label}`]
          )}
          defaultValue={sort}
        />
      </FilterBar>

      <FilterChips
        path="/inventory"
        params={params}
        labels={{
          q: text ? `“${text}”` : undefined,
          category: category && CATEGORIES[category].label,
          type: filters.type && TYPES[filters.type as keyof typeof TYPES].label,
          status:
            filters.status &&
            ASSET_STATUSES[filters.status as keyof typeof ASSET_STATUSES],
          condition:
            filters.condition &&
            ASSET_CONDITIONS[
              filters.condition as keyof typeof ASSET_CONDITIONS
            ],
          locationId: filters.locationId && locations[filters.locationId],
          assignedUserId:
            filters.assignedUserId && userName(filters.assignedUserId),
          archived: archived ? "Archived" : undefined,
        }}
      />

      {rows.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={SearchXIcon}
            title="No devices match"
            description="Try other words or remove some filters."
          >
            <Link
              href="/inventory"
              className={buttonVariants({ variant: "outline" })}
            >
              Clear filters
            </Link>
          </EmptyState>
        ) : (
          <EmptyState
            icon={BoxesIcon}
            title="No devices yet"
            description="Devices you add appear here."
          >
            {canEdit && (
              <Link href="/inventory/new" className={buttonVariants()}>
                <PlusIcon aria-hidden />
                Add device
              </Link>
            )}
          </EmptyState>
        )
      ) : view === "cards" ? (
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
                ["User", userName(asset.assignedUserId)],
              ]}
            />
          ))}
        </CardGrid>
      ) : (
        <DataTable
          columns={[
            "Asset tag",
            "Type",
            { label: "Brand and model", className: "hidden md:table-cell" },
            "Status",
            { label: "Condition", className: "hidden lg:table-cell" },
            { label: "Location", className: "hidden lg:table-cell" },
            { label: "User", className: "hidden sm:table-cell" },
          ]}
          empty="No devices found."
          rows={rows.map((asset) => {
            return {
              key: asset.$id,
              cells: [
                <Link
                  key="tag"
                  href={`/inventory/${asset.$id}`}
                  className="font-mono font-medium text-link hover:underline"
                >
                  {asset.assetTag}
                </Link>,
                <span key="type" className="flex items-center gap-2">
                  <DeviceIcon
                    asset={asset}
                    className="size-4 text-muted-foreground"
                  />
                  {TYPES[asset.type].label}
                </span>,
                `${asset.brand} ${asset.model}`,
                <AssetStatusBadge key="status" status={asset.status} />,
                asset.condition ? ASSET_CONDITIONS[asset.condition] : "—",
                locations[asset.locationId] ?? "—",
                userName(asset.assignedUserId),
              ],
            }
          })}
        />
      )}
      <Pagination path="/inventory" params={params} page={page} total={total} />
    </>
  )
}

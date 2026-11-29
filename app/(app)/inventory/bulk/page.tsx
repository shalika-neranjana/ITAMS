import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { DataTable } from "@/components/data-display"
import { SelectField } from "@/components/form-field"
import { InventoryTabs } from "@/components/inventory-tabs"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { Button, buttonVariants } from "@/components/ui/button"
import { listRows, type StockItem } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { specEntries, typeGroups, TYPES, typeKeys } from "@/lib/catalog"
import { can, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"

export const metadata: Metadata = { title: "Bulk items" }

export default async function StockPage({
  searchParams,
}: PageProps<"/inventory/bulk">) {
  const user = await requirePermission("assets:view")
  const search = await searchParams
  const page = pageNumber(search.page)
  const locations = await getLocations()

  const filters: Record<string, string> = {}
  if (typeKeys("quantity").some((t) => t === search.type)) {
    filters.type = search.type as string
  }
  if (
    typeof search.locationId === "string" &&
    Object.hasOwn(locations, search.locationId)
  ) {
    filters.locationId = search.locationId
  }

  const { rows, total } = await listRows<StockItem>(TABLES.stockItems, [
    ...Object.entries(filters).map(([key, value]) => Query.equal(key, value)),
    Query.orderAsc("type"),
    Query.limit(PAGE_SIZE),
    Query.offset((page - 1) * PAGE_SIZE),
  ])

  return (
    <>
      <PageHeader
        title={can(user.roles, "assets:edit") ? "Asset Inventory" : "Inventory"}
        description="Cables, consumables and accessories counted by quantity"
      >
        {can(user.roles, "stock:manage") && (
          <Link href="/inventory/bulk/new" className={buttonVariants()}>
            Add bulk item
          </Link>
        )}
      </PageHeader>

      <InventoryTabs active="bulk" />

      <form
        key={JSON.stringify(filters)}
        className="grid items-end gap-3 sm:grid-cols-3"
      >
        <SelectField
          label="Type"
          name="type"
          groups={typeGroups("quantity")}
          placeholder="All types"
          defaultValue={filters.type ?? ""}
        />
        <SelectField
          label="Location"
          name="locationId"
          options={locations}
          placeholder="All locations"
          defaultValue={filters.locationId ?? ""}
        />
        <div className="flex gap-2">
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          <Link
            href="/inventory/bulk"
            className={buttonVariants({ variant: "ghost" })}
          >
            Clear
          </Link>
        </div>
      </form>

      <DataTable
        columns={[
          "Item",
          "Brand and description",
          "Details",
          "Location",
          "Quantity",
        ]}
        empty="No bulk items found."
        rows={rows.map((item) => ({
          key: item.$id,
          cells: [
            <Link
              key="item"
              href={`/inventory/bulk/${item.$id}`}
              className="font-medium text-link underline"
            >
              {TYPES[item.type].label}
            </Link>,
            [item.brand, item.model].filter(Boolean).join(" ") || "—",
            specEntries(item.type, item.specs)
              .map(([label, value]) => `${label}: ${value}`)
              .join(", ") || "—",
            locations[item.locationId] ?? "—",
            item.quantity,
          ],
        }))}
      />
      <Pagination
        path="/inventory/bulk"
        params={filters}
        page={page}
        total={total}
      />
    </>
  )
}

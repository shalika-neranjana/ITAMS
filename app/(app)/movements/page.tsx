import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { DataTable, Section } from "@/components/data-display"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import {
  listRows,
  type AuditLog,
  type StockItem,
  type StockMovement,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { TYPES } from "@/lib/catalog"
import { formatDateTime } from "@/lib/format"
import { TABLES } from "@/lib/itams"
import { assetsById, getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "Stock Movements" }

const MOVEMENTS: Record<string, string> = {
  "asset.reserve": "Reserved",
  "asset.transfer": "Sent to IT Branch",
  "asset.release": "Reservation released",
  "asset.assign": "Issued",
  "asset.return": "Returned",
}

export default async function MovementsPage({
  searchParams,
}: PageProps<"/movements">) {
  await requirePermission("requests:handle")
  const page = pageNumber((await searchParams).page)

  const [devices, quantities, { names }] = await Promise.all([
    listRows<AuditLog>(TABLES.auditLogs, [
      Query.equal("action", Object.keys(MOVEMENTS)),
      Query.orderDesc("$createdAt"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    listRows<StockMovement>(TABLES.stockMovements, [
      Query.orderDesc("$createdAt"),
      Query.limit(50),
    ]),
    getPeople(),
  ])
  const assets = await assetsById(devices.rows.map((r) => r.entityId))

  const itemIds = [...new Set(quantities.rows.map((r) => r.itemId))]
  const items = new Map(
    (itemIds.length
      ? (
          await listRows<StockItem>(TABLES.stockItems, [
            Query.equal("$id", itemIds),
            Query.limit(itemIds.length),
          ])
        ).rows
      : []
    ).map((item) => [item.$id, item])
  )

  /** The other person, recorded as "user=<id>". */
  const person = (details: string | null) =>
    names.get(details?.match(/user=(\S+)/)?.[1] ?? "") ?? "—"

  return (
    <>
      <PageHeader
        title="Stock Movements"
        description="Issue, transfer and return history"
      />

      <Section title="Devices">
        <DataTable
          columns={["Date", "Movement", "Device", "User", "Recorded by"]}
          empty="No device movements yet."
          rows={devices.rows.map((entry) => ({
            key: entry.$id,
            cells: [
              formatDateTime(entry.$createdAt),
              MOVEMENTS[entry.action],
              <Link
                key="device"
                href={`/inventory/${entry.entityId}`}
                className="text-link hover:underline"
              >
                {assets.get(entry.entityId)?.assetTag ?? "Unknown"}
              </Link>,
              person(entry.details),
              names.get(entry.actorId) ?? "Unknown",
            ],
          }))}
        />
        <Pagination
          path="/movements"
          params={{}}
          page={page}
          total={devices.total}
        />
      </Section>

      <Section
        title="Latest quantity changes"
        description="The 50 most recent changes to bulk items"
      >
        <DataTable
          columns={[
            "Date",
            "Item",
            "Change",
            "Balance",
            "Reason",
            "Recorded by",
          ]}
          empty="No quantity changes yet."
          rows={quantities.rows.map((entry) => {
            const item = items.get(entry.itemId)
            return {
              key: entry.$id,
              cells: [
                formatDateTime(entry.$createdAt),
                <Link
                  key="item"
                  href={`/inventory/bulk/${entry.itemId}`}
                  className="text-link hover:underline"
                >
                  {item ? TYPES[item.type].label : "Unknown"}
                </Link>,
                <span
                  key="change"
                  className={
                    entry.change > 0
                      ? "font-medium text-success tabular-nums"
                      : "font-medium text-destructive tabular-nums"
                  }
                >
                  {entry.change > 0 ? `+${entry.change}` : entry.change}
                </span>,
                entry.balance,
                entry.reason,
                names.get(entry.actorId) ?? "Unknown",
              ],
            }
          })}
        />
      </Section>
    </>
  )
}

import type { Metadata } from "next"
import { Query } from "node-appwrite"

import { DataTable } from "@/components/data-display"
import { SelectField } from "@/components/form-field"
import { FilterBar } from "@/components/list-controls"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { listRows, type AuditLog } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { formatDateTime } from "@/lib/format"
import { TABLES } from "@/lib/itams"
import { getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "Audit Logs" }

const ENTITIES = {
  user: "Users",
  asset: "Assets",
  ip: "IP addresses",
  stock: "Bulk items",
  request: "Requests",
  location: "Locations",
  brand: "Brands",
  supplier: "Suppliers",
  setting: "Settings",
}

export default async function AuditLogsPage({
  searchParams,
}: PageProps<"/audit-logs">) {
  await requirePermission("system:manage")
  const search = await searchParams
  const page = pageNumber(search.page)
  const entity =
    typeof search.entity === "string" && Object.hasOwn(ENTITIES, search.entity)
      ? search.entity
      : undefined

  const [{ rows, total }, { names }] = await Promise.all([
    listRows<AuditLog>(TABLES.auditLogs, [
      ...(entity ? [Query.equal("entityType", entity)] : []),
      Query.orderDesc("$createdAt"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    getPeople(),
  ])

  return (
    <>
      <PageHeader title="Audit Logs" description="System activity" />
      <FilterBar key={entity ?? ""}>
        <SelectField
          label="Records"
          name="entity"
          className="w-full sm:w-48 [&_label]:sr-only"
          options={ENTITIES}
          placeholder="All records"
          defaultValue={entity ?? ""}
        />
      </FilterBar>
      <DataTable
        columns={["Date", "Who", "Action", "Record", "Details"]}
        empty="No activity found."
        rows={rows.map((entry) => ({
          key: entry.$id,
          cells: [
            <time
              key="date"
              dateTime={entry.$createdAt}
              className="whitespace-nowrap"
            >
              {formatDateTime(entry.$createdAt)}
            </time>,
            entry.actorId === "script"
              ? "Setup script"
              : (names.get(entry.actorId) ?? "Unknown"),
            <code key="action" className="bg-muted px-1 py-0.5 text-xs">
              {entry.action}
            </code>,
            <span key="record" className="font-mono text-xs">
              {entry.entityType} {entry.entityId}
            </span>,
            entry.details || "—",
          ],
        }))}
      />
      <Pagination
        path="/audit-logs"
        params={entity ? { entity } : {}}
        page={page}
        total={total}
      />
    </>
  )
}

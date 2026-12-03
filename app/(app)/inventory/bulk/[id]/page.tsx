import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Query } from "node-appwrite"

import { moveStock, updateStockItem } from "@/app/(app)/inventory/bulk/actions"
import { StockFields } from "@/app/(app)/inventory/bulk/stock-fields"
import { PencilIcon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { FormSheet } from "@/components/form-dialog"
import { DataTable, DetailList, Section } from "@/components/data-display"
import { SelectField, TextField } from "@/components/form-field"
import { PageHeader } from "@/components/page-parts"
import {
  getRow,
  listAllRows,
  listRows,
  type Profile,
  type StockItem,
  type StockMovement,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { categoryLabel, specEntries, TYPES } from "@/lib/catalog"
import { formatDateTime } from "@/lib/format"
import { isRowId } from "@/lib/forms"
import { can, TABLES } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"

export const metadata: Metadata = { title: "Bulk item" }

export default async function StockItemPage({
  params,
}: PageProps<"/inventory/bulk/[id]">) {
  const user = await requirePermission("assets:view")
  const { id } = await params
  const item = isRowId(id)
    ? await getRow<StockItem>(TABLES.stockItems, id)
    : null
  if (!item) notFound()

  const [movements, profiles, locations] = await Promise.all([
    listRows<StockMovement>(TABLES.stockMovements, [
      Query.equal("itemId", id),
      Query.orderDesc("$createdAt"),
      Query.limit(100),
    ]),
    listAllRows<Profile>(TABLES.profiles),
    getLocations(),
  ])
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))
  const editable = can(user.roles, "stock:manage")

  return (
    <>
      <PageHeader
        back={{ href: "/inventory/bulk", label: "Bulk items" }}
        title={TYPES[item.type].label}
        description={[item.brand, item.model].filter(Boolean).join(" ")}
      >
        <p className="mr-2 text-sm">
          <span className="text-2xl font-semibold tabular-nums">
            {item.quantity}
          </span>{" "}
          in stock
        </p>
        {editable && (
          <FormSheet
            label="Edit"
            icon={<PencilIcon aria-hidden />}
            variant="outline"
            title={`Edit ${TYPES[item.type].label}`}
          >
            <ActionForm
              action={updateStockItem.bind(null, item.$id)}
              submitLabel="Save changes"
            >
              <StockFields item={item} />
            </ActionForm>
          </FormSheet>
        )}
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title="Details">
          <DetailList
            items={[
              ["Category", categoryLabel(item.type)],
              ["Brand", item.brand || "—"],
              ["Model or description", item.model || "—"],
              ...specEntries(item.type, item.specs),
              ["Location", locations[item.locationId] ?? "—"],
              ["Remarks", item.remarks || "—"],
            ]}
          />
        </Section>

        {editable && (
          <Section title="Receive or issue">
            <ActionForm
              action={moveStock.bind(null, item.$id)}
              submitLabel="Record"
              successMessage="Movement recorded."
              resetOnSuccess
            >
              <SelectField
                label="Movement"
                name="direction"
                options={{ receive: "Receive into stock", issue: "Issue out" }}
              />
              <TextField
                label="Quantity"
                name="amount"
                type="number"
                min={1}
                step={1}
                required
              />
              <TextField
                label="Reason or reference"
                name="reason"
                maxLength={256}
                placeholder="Issued to Legal division"
                required
              />
            </ActionForm>
          </Section>
        )}
      </div>

      <Section title="Quantity history">
        <DataTable
          columns={["Date", "Change", "Balance", "Reason", "Recorded by"]}
          empty="No movements yet."
          rows={movements.rows.map((entry) => ({
            key: entry.$id,
            cells: [
              formatDateTime(entry.$createdAt),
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
              <span key="balance" className="tabular-nums">
                {entry.balance}
              </span>,
              entry.reason,
              names.get(entry.actorId) ?? "Unknown",
            ],
          }))}
        />
      </Section>
    </>
  )
}

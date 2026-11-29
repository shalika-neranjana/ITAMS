import type { Metadata } from "next"

import { createStockItem } from "@/app/(app)/inventory/bulk/actions"
import { StockFields } from "@/app/(app)/inventory/bulk/stock-fields"
import { ActionForm } from "@/components/action-form"
import { PageHeader } from "@/components/page-parts"
import { requirePermission } from "@/lib/auth/user"

export const metadata: Metadata = { title: "Add bulk item" }

export default async function NewStockItemPage() {
  await requirePermission("stock:manage")

  return (
    <>
      <PageHeader
        title="Add bulk item"
        back={{ href: "/inventory/bulk", label: "bulk items" }}
      />
      <ActionForm
        action={createStockItem}
        submitLabel="Add bulk item"
        className="max-w-2xl"
      >
        <StockFields />
      </ActionForm>
    </>
  )
}

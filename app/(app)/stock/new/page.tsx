import type { Metadata } from "next"

import { createStockItem } from "@/app/(app)/stock/actions"
import { StockFields } from "@/app/(app)/stock/stock-fields"
import { ActionForm } from "@/components/action-form"
import { PageHeader } from "@/components/page-parts"
import { requirePermission } from "@/lib/auth/user"

export const metadata: Metadata = { title: "Add stock item" }

export default async function NewStockItemPage() {
  await requirePermission("stock:manage")

  return (
    <>
      <PageHeader
        title="Add stock item"
        back={{ href: "/stock", label: "stock" }}
      />
      <ActionForm
        action={createStockItem}
        submitLabel="Add stock item"
        className="max-w-2xl"
      >
        <StockFields />
      </ActionForm>
    </>
  )
}

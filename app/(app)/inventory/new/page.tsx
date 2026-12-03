import type { Metadata } from "next"

import { createAsset } from "@/app/(app)/inventory/actions"
import { AssetFields } from "@/app/(app)/inventory/asset-fields"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { PageHeader } from "@/components/page-parts"
import { requirePermission } from "@/lib/auth/user"

export const metadata: Metadata = { title: "Add asset" }

export default async function NewAssetPage() {
  await requirePermission("assets:edit")

  return (
    <>
      <PageHeader
        title="Add asset"
        back={{ href: "/inventory", label: "Inventory" }}
      />
      <Section title="Device details" className="max-w-3xl">
        <ActionForm action={createAsset} submitLabel="Add asset">
          <AssetFields />
        </ActionForm>
      </Section>
    </>
  )
}

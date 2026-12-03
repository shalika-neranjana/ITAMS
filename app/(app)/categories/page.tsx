import type { Metadata } from "next"

import { saveCategories } from "@/app/(app)/settings/actions"
import { ActionForm } from "@/components/action-form"
import { CheckboxField } from "@/components/form-field"
import { PageHeader } from "@/components/page-parts"
import { requirePermission } from "@/lib/auth/user"
import { CATEGORIES } from "@/lib/catalog"
import { getDisabledTypes } from "@/lib/lookups"

export const metadata: Metadata = { title: "Asset Categories" }

export default async function CategoriesPage() {
  await requirePermission("system:manage")
  const disabled = await getDisabledTypes()

  return (
    <>
      <PageHeader
        title="Asset Categories"
        description="Untick a type to stop it being chosen for new records."
      />
      <ActionForm
        key={disabled.join()}
        action={saveCategories}
        submitLabel="Save"
        successMessage="Categories saved."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(CATEGORIES).map(([key, category]) => (
            <fieldset
              key={key}
              className="flex flex-col gap-2 border bg-card p-4 pt-2"
            >
              <legend className="px-1 text-xs font-semibold">
                {category.label}
              </legend>
              {Object.entries(category.types).map(([type, info]) => (
                <CheckboxField
                  key={type}
                  label={info.label}
                  name={type}
                  defaultChecked={!disabled.includes(type)}
                />
              ))}
            </fieldset>
          ))}
        </div>
      </ActionForm>
    </>
  )
}

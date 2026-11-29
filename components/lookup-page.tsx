import { Query } from "node-appwrite"

import { addEntry, deleteEntry, renameEntry } from "@/app/(app)/lookup-actions"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { TextField } from "@/components/form-field"
import { PageHeader } from "@/components/page-parts"
import { listAllRows, type Named } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { LOOKUP_LISTS, type LookupList } from "@/lib/lookup-lists"

/** Add, rename and delete for one of the administrator's lists. */
export async function LookupPage({ list }: { list: LookupList }) {
  await requirePermission("system:manage")
  const { title, noun, table, max } = LOOKUP_LISTS[list]
  const rows = await listAllRows<Named>(table, [Query.orderAsc("name")])

  return (
    <>
      <PageHeader
        title={title}
        description={`${rows.length} listed. One that is in use can't be deleted.`}
      />
      <div className="max-w-lg">
        <Section title={`Add a ${noun}`}>
          <ActionForm
            action={addEntry.bind(null, list)}
            submitLabel="Add"
            resetOnSuccess
          >
            <TextField label="Name" name="name" maxLength={max} required />
          </ActionForm>
        </Section>
      </div>
      <ul className="flex max-w-lg flex-col divide-y border-y empty:hidden">
        {rows.map((row) => (
          <li key={row.$id} className="flex flex-col gap-2 py-3 text-sm">
            <details>
              <summary className="cursor-pointer font-medium">
                {row.name}
              </summary>
              <div className="flex flex-col gap-3 pt-3">
                <ActionForm
                  key={row.name}
                  action={renameEntry.bind(null, list, row.$id)}
                  submitLabel="Rename"
                >
                  <TextField
                    label="Name"
                    name="name"
                    id={`name-${row.$id}`}
                    maxLength={max}
                    defaultValue={row.name}
                    required
                  />
                </ActionForm>
                <ActionForm
                  action={deleteEntry.bind(null, list, row.$id)}
                  submitLabel={`Delete ${noun}`}
                  variant="destructive"
                  className="w-fit"
                />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  )
}

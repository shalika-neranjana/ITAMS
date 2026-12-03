import { ListIcon, PencilIcon, PlusIcon } from "lucide-react"
import { Query } from "node-appwrite"

import { addEntry, deleteEntry, renameEntry } from "@/app/(app)/lookup-actions"
import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-display"
import { FormDialog } from "@/components/form-dialog"
import { TextField } from "@/components/form-field"
import { EmptyState, PageHeader } from "@/components/page-parts"
import { listAllRows, type Named } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { formatDate } from "@/lib/format"
import { LOOKUP_LISTS, type LookupList } from "@/lib/lookup-lists"

/** Add, rename and delete for one of the administrator's lists. */
export async function LookupPage({ list }: { list: LookupList }) {
  await requirePermission("system:manage")
  const { title, noun, table, max } = LOOKUP_LISTS[list]
  const rows = await listAllRows<Named>(table, [Query.orderAsc("name")])

  const add = (variant: "default" | "outline") => (
    <FormDialog
      label={`Add ${noun}`}
      icon={<PlusIcon aria-hidden />}
      variant={variant}
      title={`Add a ${noun}`}
    >
      <ActionForm
        action={addEntry.bind(null, list)}
        submitLabel="Add"
        resetOnSuccess
      >
        <TextField
          label="Name"
          name="name"
          id={`add-${list}`}
          maxLength={max}
          required
          autoFocus
        />
      </ActionForm>
    </FormDialog>
  )

  return (
    <>
      <PageHeader
        title={title}
        description={`${rows.length} listed. One that is in use can't be deleted.`}
      >
        {add("default")}
      </PageHeader>

      {rows.length === 0 ? (
        <EmptyState
          icon={ListIcon}
          title={`No ${title.toLowerCase()} yet`}
          description={`Add the first ${noun} to choose it on records.`}
        >
          {add("outline")}
        </EmptyState>
      ) : (
        <DataTable
          className="max-w-3xl"
          columns={[
            "Name",
            { label: "Added", className: "hidden sm:table-cell" },
            { label: "Actions", srOnly: true, className: "text-right" },
          ]}
          empty=""
          rows={rows.map((row) => ({
            key: row.$id,
            cells: [
              <span key="name" className="font-medium">
                {row.name}
              </span>,
              formatDate(row.$createdAt),
              <div key="actions" className="flex justify-end gap-1">
                <FormDialog
                  label="Rename"
                  triggerAriaLabel={` ${row.name}`}
                  icon={<PencilIcon aria-hidden />}
                  variant="ghost"
                  size="sm"
                  title={`Rename ${row.name}`}
                >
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
                </FormDialog>
                <ActionForm
                  action={deleteEntry.bind(null, list, row.$id)}
                  submitLabel="Delete"
                  successMessage={`${row.name} deleted.`}
                  variant="destructive"
                  size="sm"
                  confirm={{
                    title: `Delete ${row.name}?`,
                    description: `The ${noun} is removed from the list. One that is in use can't be deleted.`,
                  }}
                />
              </div>,
            ],
          }))}
        />
      )}
    </>
  )
}

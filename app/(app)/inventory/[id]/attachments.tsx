import { Query } from "node-appwrite"

import { deleteFile, uploadFile } from "@/app/(app)/inventory/file-actions"
import { ActionForm } from "@/components/action-form"
import { DataTable, Section } from "@/components/data-display"
import { SelectField, TextField } from "@/components/form-field"
import { listRows, type AssetFile } from "@/lib/appwrite/db"
import { formatDate, formatSize } from "@/lib/format"
import { FILE_EXTENSIONS, FILE_KINDS, TABLES } from "@/lib/itams"

/** Photos, invoices and warranty documents. */
export async function Attachments({
  assetId,
  editable,
}: {
  assetId: string
  editable: boolean
}) {
  const { rows } = await listRows<AssetFile>(TABLES.assetFiles, [
    Query.equal("assetId", assetId),
    Query.orderDesc("$createdAt"),
    Query.limit(100),
  ])

  return (
    <Section title="Attachments">
      <DataTable
        columns={[
          "File",
          "Kind",
          "Size",
          "Added",
          ...(editable ? ["Actions"] : []),
        ]}
        empty="No files attached."
        rows={rows.map((file) => ({
          key: file.$id,
          cells: [
            <a
              key="name"
              href={`/inventory/${assetId}/files/${file.$id}`}
              className="text-link underline"
              download
            >
              {file.name}
            </a>,
            FILE_KINDS[file.kind],
            formatSize(file.size),
            formatDate(file.$createdAt),
            ...(editable
              ? [
                  <ActionForm
                    key="delete"
                    action={deleteFile.bind(null, file.$id)}
                    submitLabel="Delete"
                    variant="destructive"
                    className="w-fit"
                  />,
                ]
              : []),
          ],
        }))}
      />
      {editable && (
        <ActionForm
          action={uploadFile.bind(null, assetId)}
          submitLabel="Upload"
          resetOnSuccess
          className="max-w-lg"
        >
          <SelectField label="Kind" name="kind" options={FILE_KINDS} />
          <TextField
            label="File (up to 10 MB)"
            name="file"
            type="file"
            accept={FILE_EXTENSIONS.map((e) => `.${e}`).join(",")}
            required
          />
        </ActionForm>
      )}
    </Section>
  )
}

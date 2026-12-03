import { FileTextIcon, UploadIcon } from "lucide-react"
import { Query } from "node-appwrite"

import { deleteFile, uploadFile } from "@/app/(app)/inventory/file-actions"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { FormDialog } from "@/components/form-dialog"
import { SelectField, TextField } from "@/components/form-field"
import { ImagePreview } from "@/components/image-preview"
import { listRows, type AssetFile } from "@/lib/appwrite/db"
import { formatDate, formatSize } from "@/lib/format"
import { FILE_EXTENSIONS, FILE_KINDS, previewType, TABLES } from "@/lib/itams"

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
    <Section
      title="Attachments"
      description="Photos, invoices and warranty documents"
      actions={
        editable && (
          <FormDialog
            label="Upload"
            icon={<UploadIcon aria-hidden />}
            variant="outline"
            size="sm"
            title="Upload a file"
            description={`Up to 4 MB: ${FILE_EXTENSIONS.join(", ")}.`}
          >
            <ActionForm
              action={uploadFile.bind(null, assetId)}
              submitLabel="Upload"
              successMessage="File uploaded."
              resetOnSuccess
            >
              <SelectField label="Kind" name="kind" options={FILE_KINDS} />
              <TextField
                label="File"
                name="file"
                type="file"
                accept={FILE_EXTENSIONS.map((e) => `.${e}`).join(",")}
                required
              />
            </ActionForm>
          </FormDialog>
        )
      }
    >
      {rows.length === 0 && (
        <p className="text-muted-foreground">No files attached.</p>
      )}
      <ul className="flex flex-col divide-y empty:hidden">
        {rows.map((file) => {
          const href = `/inventory/${assetId}/files/${file.$id}`
          const meta = `${FILE_KINDS[file.kind]} · ${formatSize(file.size)} · ${formatDate(file.$createdAt)}`
          return (
            <li
              key={file.$id}
              className="flex items-center gap-3 py-2 first:pt-0 last:pb-0"
            >
              {previewType(file.name) ? (
                <ImagePreview
                  src={`${href}?preview`}
                  download={href}
                  name={file.name}
                  description={meta}
                />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center border bg-muted text-muted-foreground">
                  <FileTextIcon aria-hidden className="size-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <a
                  href={href}
                  download
                  className="block truncate font-medium text-link hover:underline"
                >
                  {file.name}
                </a>
                <p className="text-xs text-muted-foreground">{meta}</p>
              </div>
              {editable && (
                <ActionForm
                  action={deleteFile.bind(null, file.$id)}
                  submitLabel="Delete"
                  successMessage="File deleted."
                  variant="destructive"
                  size="sm"
                  confirm={{
                    title: `Delete ${file.name}?`,
                    description: "The file is removed for good.",
                  }}
                />
              )}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

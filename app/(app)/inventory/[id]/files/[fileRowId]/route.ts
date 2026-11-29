import { getRow, type AssetFile } from "@/lib/appwrite/db"
import { createAdminClient } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { isRowId } from "@/lib/forms"
import { FILE_BUCKET_ID, TABLES } from "@/lib/itams"

/** Downloads an attachment after checking the user's role. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/inventory/[id]/files/[fileRowId]">
) {
  await requirePermission("assets:view")
  const { id, fileRowId } = await params
  const row = isRowId(fileRowId)
    ? await getRow<AssetFile>(TABLES.assetFiles, fileRowId)
    : null
  if (!row || row.assetId !== id) {
    return new Response("Not found", { status: 404 })
  }

  const body = await createAdminClient().storage.getFileDownload({
    bucketId: FILE_BUCKET_ID,
    fileId: row.fileId,
  })

  // Always a download, so an uploaded file never renders on this site.
  return new Response(body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  })
}

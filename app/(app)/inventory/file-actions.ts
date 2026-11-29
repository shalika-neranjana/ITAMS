"use server"

import { revalidatePath } from "next/cache"
import { ID } from "node-appwrite"

import {
  audit,
  createRow,
  deleteRow,
  getRow,
  type AssetFile,
} from "@/lib/appwrite/db"
import { createAdminClient, isAppwriteError } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { isRowId, type ActionState } from "@/lib/forms"
import {
  FILE_BUCKET_ID,
  FILE_EXTENSIONS,
  FILE_KINDS,
  FILE_MAX_BYTES,
  TABLES,
} from "@/lib/itams"

export async function uploadFile(
  assetId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  if (!isRowId(assetId) || !(await getRow(TABLES.assets, assetId))) {
    return { error: "Unknown asset." }
  }

  const kind = String(formData.get("kind") ?? "")
  if (!Object.hasOwn(FILE_KINDS, kind)) return { error: "Choose a file type." }

  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a file." }
  }
  if (file.size > FILE_MAX_BYTES) return { error: "The file is over 10 MB." }
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  if (!FILE_EXTENSIONS.includes(extension)) {
    return { error: `Allowed file types: ${FILE_EXTENSIONS.join(", ")}.` }
  }

  const { storage } = createAdminClient()
  const fileId = ID.unique()
  try {
    await storage.createFile({ bucketId: FILE_BUCKET_ID, fileId, file })
  } catch (cause) {
    if (isAppwriteError(cause, 400)) {
      return { error: "That file was not accepted." }
    }
    throw cause
  }

  try {
    await createRow(TABLES.assetFiles, {
      assetId,
      fileId,
      name: file.name.slice(-255),
      kind,
      size: file.size,
      uploadedBy: user.id,
    })
  } catch (cause) {
    // Don't leave a file that nothing points to.
    await storage.deleteFile({ bucketId: FILE_BUCKET_ID, fileId })
    throw cause
  }
  await audit({
    actorId: user.id,
    action: "asset.file.add",
    entityType: "asset",
    entityId: assetId,
    details: file.name.slice(-255),
  })

  revalidatePath(`/inventory/${assetId}`)
  return { message: "Uploaded." }
}

export async function deleteFile(rowId: string): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  const row = isRowId(rowId)
    ? await getRow<AssetFile>(TABLES.assetFiles, rowId)
    : null
  if (!row) return { error: "Unknown file." }

  try {
    await createAdminClient().storage.deleteFile({
      bucketId: FILE_BUCKET_ID,
      fileId: row.fileId,
    })
  } catch (cause) {
    if (!isAppwriteError(cause, 404)) throw cause
  }
  await deleteRow(TABLES.assetFiles, rowId)
  await audit({
    actorId: user.id,
    action: "asset.file.delete",
    entityType: "asset",
    entityId: row.assetId,
    details: row.name,
  })

  revalidatePath(`/inventory/${row.assetId}`)
  return {}
}

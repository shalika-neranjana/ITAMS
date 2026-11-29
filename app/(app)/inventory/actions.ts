"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { ID, Query } from "node-appwrite"
import { z } from "zod"

import {
  audit,
  createRow,
  getRow,
  Rejected,
  listRows,
  transaction,
  updateRow,
  type Asset,
  type AssetAssignment,
  type IpAddress,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { field, parseForm, rowId, type ActionState } from "@/lib/forms"
import { ASSET_TYPES, LOCATIONS, TABLES } from "@/lib/itams"

const CHANGED = "This record was changed by someone else. Reload and try again."
const DUPLICATE_TAG = "Another asset already uses that asset tag."

const optionalDate = z
  .union([z.literal(""), z.iso.date("Enter a valid date.")])
  .transform((value) => (value ? `${value}T00:00:00.000+00:00` : null))

const keys = (object: object) => Object.keys(object) as [string, ...string[]]

const assetSchema = z
  .object({
    assetTag: field("an asset tag", 64),
    type: z.enum(keys(ASSET_TYPES), "Choose a type."),
    brand: field("a brand", 64),
    model: field("a model", 128),
    serialNo: field("a serial number", 128),
    // Missing while assigned: only assigning and returning change that status.
    status: z.enum(["in_store", "under_repair", "disposed"]).optional(),
    locationId: z.enum(keys(LOCATIONS), "Choose a location."),
    purchaseDate: optionalDate,
    warrantyEnd: optionalDate,
  })
  .refine(
    (v) => !v.purchaseDate || !v.warrantyEnd || v.warrantyEnd >= v.purchaseDate,
    {
      path: ["warrantyEnd"],
      message: "The warranty can't end before the purchase date.",
    }
  )

export async function createAsset(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("inventory:edit")
  const { data, error } = parseForm(assetSchema, formData)
  if (error !== undefined) return { error }

  const id = ID.unique()
  try {
    await transaction(async (tx) => {
      await createRow(
        TABLES.assets,
        { ...data, status: data.status ?? "in_store" },
        { rowId: id, transactionId: tx }
      )
      await audit(
        {
          actorId: user.id,
          action: "asset.create",
          entityType: "asset",
          entityId: id,
          details: data.assetTag,
        },
        tx
      )
    })
  } catch (cause) {
    if (isAppwriteError(cause, 409)) return { error: DUPLICATE_TAG }
    throw cause
  }

  revalidatePath("/inventory")
  redirect(`/inventory/${id}`)
}

export async function updateAsset(
  assetId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("inventory:edit")
  if (!rowId.safeParse(assetId).success) return { error: "Unknown asset." }
  const { data, error } = parseForm(assetSchema, formData)
  if (error !== undefined) return { error }

  // A disposed device must not keep hold of an IP address.
  const heldIps =
    data.status === "disposed"
      ? (
          await listRows<IpAddress>(TABLES.ipAddresses, [
            Query.equal("assetId", assetId),
          ])
        ).rows
      : []

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (!asset) {
        throw new Rejected("Unknown asset.")
      }
      const status =
        asset.status === "assigned" ? "assigned" : (data.status ?? asset.status)
      await updateRow(TABLES.assets, assetId, { ...data, status }, tx)
      if (status === "disposed") {
        for (const ip of heldIps) {
          await updateRow(
            TABLES.ipAddresses,
            ip.$id,
            { status: "free", assetId: null },
            tx
          )
        }
      }
      await audit(
        {
          actorId: user.id,
          action: "asset.update",
          entityType: "asset",
          entityId: assetId,
          details: `status=${status}`,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) {
      return { error: `${DUPLICATE_TAG} If not, reload and try again.` }
    }
    throw cause
  }

  revalidatePath("/inventory")
  return { message: "Saved." }
}

export async function assignAsset(
  assetId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("inventory:edit")
  const { data, error } = parseForm(z.object({ userId: rowId }), formData)
  if (error !== undefined) return { error: "Choose a user." }
  if (!rowId.safeParse(assetId).success) return { error: "Unknown asset." }
  if (!(await getRow(TABLES.profiles, data.userId))) {
    return { error: "Unknown user." }
  }

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (asset?.status !== "in_store") {
        throw new Rejected("Only an asset that is In Store can be assigned.")
      }
      await updateRow(
        TABLES.assets,
        assetId,
        { status: "assigned", assignedUserId: data.userId },
        tx
      )
      await createRow(
        TABLES.assetAssignments,
        {
          assetId,
          userId: data.userId,
          assignedBy: user.id,
          assignedAt: new Date().toISOString(),
        },
        { transactionId: tx }
      )
      await audit(
        {
          actorId: user.id,
          action: "asset.assign",
          entityType: "asset",
          entityId: assetId,
          details: `user=${data.userId}`,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/inventory")
  return {}
}

export async function returnAsset(assetId: string): Promise<ActionState> {
  const user = await requirePermission("inventory:edit")
  if (!rowId.safeParse(assetId).success) return { error: "Unknown asset." }

  const { rows: open } = await listRows<AssetAssignment>(
    TABLES.assetAssignments,
    [Query.equal("assetId", assetId), Query.isNull("returnedAt")]
  )

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (asset?.status !== "assigned") {
        throw new Rejected("This asset isn't assigned.")
      }
      await updateRow(
        TABLES.assets,
        assetId,
        { status: "in_store", assignedUserId: null },
        tx
      )
      for (const assignment of open) {
        await updateRow(
          TABLES.assetAssignments,
          assignment.$id,
          { returnedAt: new Date().toISOString() },
          tx
        )
      }
      await audit(
        {
          actorId: user.id,
          action: "asset.return",
          entityType: "asset",
          entityId: assetId,
          details: `user=${asset.assignedUserId}`,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/inventory")
  return {}
}

"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { ID, Query } from "node-appwrite"
import { z } from "zod"

import {
  audit,
  createRow,
  getRow,
  listRows,
  Rejected,
  transaction,
  updateRow,
  type Asset,
  type IpAddress,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import {
  giveAsset,
  openAssignments,
  openLinks,
  takeBackAsset,
} from "@/lib/assets"
import { requirePermission } from "@/lib/auth/user"
import { typeKeys, type TypeKey } from "@/lib/catalog"
import {
  field,
  isRowId,
  oneOf,
  optionalDate,
  optionalText,
  parseForm,
  rowId,
  type ActionState,
} from "@/lib/forms"
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  canBeAssigned,
  editableStatuses,
  isOutOfService,
  TABLES,
  type AssetStatus,
} from "@/lib/itams"
import {
  getBrands,
  getDisabledTypes,
  getLocations,
  getSuppliers,
} from "@/lib/lookups"
import { openRequestsFor } from "@/lib/requests"
import { parseSpecs } from "@/lib/specs"

const CHANGED = "This record was changed by someone else. Reload and try again."
const DUPLICATE_TAG = "Another asset already uses that asset tag."

const assetSchema = z
  .object({
    assetTag: field("an asset tag", 64),
    type: z.enum(
      typeKeys("individual") as [TypeKey, ...TypeKey[]],
      "Choose a type."
    ),
    brand: field("a brand", 64),
    model: field("a model", 128),
    serialNo: optionalText("Serial number", 128),
    status: oneOf(ASSET_STATUSES, "Choose a status."),
    condition: oneOf(ASSET_CONDITIONS, "Choose a condition."),
    locationId: field("a location", 36),
    supplier: optionalText("Supplier", 128),
    purchaseDate: optionalDate,
    purchasePrice: z
      .string()
      .trim()
      .regex(/^(\d{1,12}(\.\d{1,2})?)?$/, "Enter a price, such as 125000.00.")
      .transform((value) => (value ? Number(value) : null)),
    warrantyEnd: optionalDate,
    remarks: optionalText("Remarks", 2000),
  })
  .refine(
    (v) => !v.purchaseDate || !v.warrantyEnd || v.warrantyEnd >= v.purchaseDate,
    { message: "The warranty can't expire before the purchase date." }
  )

/**
 * Validates the form. Brand, supplier and location must be on the
 * administrator's lists, though an asset may keep a value it already has.
 */
async function parseAsset(formData: FormData, current?: Asset) {
  const { data, error } = parseForm(assetSchema, formData)
  if (error !== undefined) return { error }
  const [locations, brands, suppliers, disabled] = await Promise.all([
    getLocations(),
    getBrands(),
    getSuppliers(),
    getDisabledTypes(),
  ])
  if (!Object.hasOwn(locations, data.locationId)) {
    return { error: "Choose a location." }
  }
  if (data.brand !== current?.brand && !brands.includes(data.brand)) {
    return { error: "Choose a brand from the list." }
  }
  if (
    data.supplier &&
    data.supplier !== current?.supplier &&
    !suppliers.includes(data.supplier)
  ) {
    return { error: "Choose a supplier from the list." }
  }
  if (data.type !== current?.type && disabled.includes(data.type)) {
    return { error: "That type is switched off." }
  }
  const { specs, error: specError } = parseSpecs(data.type, formData)
  if (specError !== undefined) return { error: specError }
  return {
    data: { ...data, status: data.status as AssetStatus, specs },
  }
}

export async function createAsset(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  const { data, error } = await parseAsset(formData)
  if (!data) return { error }
  if (!editableStatuses(false).includes(data.status)) {
    return { error: "Add the asset first, then assign it to a user." }
  }

  const id = ID.unique()
  try {
    await transaction(async (tx) => {
      await createRow(TABLES.assets, data, { rowId: id, transactionId: tx })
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
  const user = await requirePermission("assets:edit")
  const current = isRowId(assetId)
    ? await getRow<Asset>(TABLES.assets, assetId)
    : null
  if (!current) return { error: "Unknown asset." }
  const { data, error } = await parseAsset(formData, current)
  if (!data) return { error }

  // A retired or disposed device gives up its IP addresses and connections.
  const leaving = isOutOfService(data.status)
  const heldIps = leaving
    ? (
        await listRows<IpAddress>(TABLES.ipAddresses, [
          Query.equal("assetId", assetId),
        ])
      ).rows
    : []
  const links = leaving
    ? [
        ...(await openLinks("assetId", assetId)),
        ...(await openLinks("hostId", assetId)),
      ]
    : []

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (!asset) throw new Rejected("Unknown asset.")
      if (asset.archivedAt) {
        throw new Rejected("Restore the asset before editing it.")
      }
      if (asset.requestId) {
        if (data.status !== "reserved") {
          throw new Rejected("This asset is reserved for a request.")
        }
      } else if (
        !editableStatuses(Boolean(asset.assignedUserId)).includes(data.status)
      ) {
        throw new Rejected(
          asset.assignedUserId
            ? "Return the asset before changing it to that status."
            : "Use Assign to give the asset to a user."
        )
      }
      await updateRow(TABLES.assets, assetId, data, tx)
      for (const ip of heldIps) {
        await updateRow(
          TABLES.ipAddresses,
          ip.$id,
          { status: "free", assetId: null },
          tx
        )
      }
      for (const link of links) {
        await updateRow(
          TABLES.assetLinks,
          link.$id,
          { unlinkedAt: new Date().toISOString() },
          tx
        )
      }
      await audit(
        {
          actorId: user.id,
          action: "asset.update",
          entityType: "asset",
          entityId: assetId,
          details: `status=${data.status} condition=${data.condition}`,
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
  const user = await requirePermission("assets:issue")
  const target = rowId.safeParse(formData.get("userId"))
  if (!target.success) return { error: "Choose a user." }
  if (!isRowId(assetId)) return { error: "Unknown asset." }
  if (!(await getRow(TABLES.profiles, target.data))) {
    return { error: "Unknown user." }
  }
  const connected = formData.has("includeConnected")
    ? await openLinks("hostId", assetId)
    : []

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (!asset || !canBeAssigned(asset)) {
        throw new Rejected(
          "Only an available or reserved asset can be assigned."
        )
      }
      await giveAsset(assetId, target.data, user.id, tx)
      for (const link of connected) {
        const item = await getRow<Asset>(TABLES.assets, link.assetId, tx)
        if (item && canBeAssigned(item)) {
          await giveAsset(item.$id, target.data, user.id, tx)
        }
      }
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/inventory")
  return {}
}

export async function returnAsset(
  assetId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("assets:issue")
  if (!isRowId(assetId)) return { error: "Unknown asset." }

  const connected = formData.has("includeConnected")
    ? await openLinks("hostId", assetId)
    : []
  const open = await openAssignments([
    assetId,
    ...connected.map((link) => link.assetId),
  ])

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (!asset?.assignedUserId) {
        throw new Rejected("This asset isn't assigned.")
      }
      await takeBackAsset(asset, open, user.id, tx)
      for (const link of connected) {
        const item = await getRow<Asset>(TABLES.assets, link.assetId, tx)
        if (item?.assignedUserId === asset.assignedUserId) {
          await takeBackAsset(item, open, user.id, tx)
        }
      }
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/inventory")
  return {}
}

/**
 * Removes an asset from the register without losing its history. It gives up
 * its IP addresses and connections.
 */
export async function archiveAsset(assetId: string): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  if (!isRowId(assetId)) return { error: "Unknown asset." }
  if ((await openRequestsFor(assetId)).length > 0) {
    return { error: "Close the open requests about this asset first." }
  }
  const [ips, asItem, asHost] = await Promise.all([
    listRows<IpAddress>(TABLES.ipAddresses, [Query.equal("assetId", assetId)]),
    openLinks("assetId", assetId),
    openLinks("hostId", assetId),
  ])
  const now = new Date().toISOString()

  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (!asset || asset.archivedAt) throw new Rejected(CHANGED)
      if (asset.assignedUserId || asset.requestId) {
        throw new Rejected(
          "An assigned or reserved asset can't be archived. Return it first."
        )
      }
      await updateRow(TABLES.assets, assetId, { archivedAt: now }, tx)
      for (const ip of ips.rows) {
        await updateRow(
          TABLES.ipAddresses,
          ip.$id,
          { status: "free", assetId: null },
          tx
        )
      }
      for (const link of [...asItem, ...asHost]) {
        await updateRow(TABLES.assetLinks, link.$id, { unlinkedAt: now }, tx)
      }
      await audit(
        {
          actorId: user.id,
          action: "asset.archive",
          entityType: "asset",
          entityId: assetId,
          details: asset.assetTag,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/inventory", "layout")
  return {}
}

export async function restoreAsset(assetId: string): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  if (!isRowId(assetId) || !(await getRow(TABLES.assets, assetId))) {
    return { error: "Unknown asset." }
  }

  await transaction(async (tx) => {
    await updateRow(TABLES.assets, assetId, { archivedAt: null }, tx)
    await audit(
      {
        actorId: user.id,
        action: "asset.restore",
        entityType: "asset",
        entityId: assetId,
      },
      tx
    )
  })

  revalidatePath("/inventory", "layout")
  return {}
}

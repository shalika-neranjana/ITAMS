"use server"

import { revalidatePath } from "next/cache"

import {
  audit,
  createRow,
  getRow,
  Rejected,
  transaction,
  updateRow,
  type Asset,
  type AssetLink,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import {
  giveAsset,
  openAssignments,
  openLinks,
  takeBackAsset,
} from "@/lib/assets"
import { requirePermission } from "@/lib/auth/user"
import { isRowId, type ActionState } from "@/lib/forms"
import { canBeAssigned, isOutOfService, TABLES } from "@/lib/itams"

const CHANGED = "This record was changed by someone else. Reload and try again."

/** Whether `assetId` is already somewhere above `hostId`. */
async function wouldLoop(assetId: string, hostId: string) {
  let current: string | undefined = hostId
  for (let depth = 0; current && depth < 20; depth++) {
    if (current === assetId) return true
    current = (await openLinks("assetId", current))[0]?.hostId
  }
  return false
}

/**
 * Connects equipment to a host such as a PC. A free item moves to the host's
 * location and user.
 */
export async function connectAsset(
  hostId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  const assetId = String(formData.get("assetId") ?? "")
  if (!isRowId(assetId)) return { error: "Choose the equipment to connect." }
  if (!isRowId(hostId)) return { error: "Unknown asset." }
  if ((await openLinks("assetId", assetId)).length > 0) {
    return { error: "That item is connected elsewhere. Disconnect it first." }
  }
  if (await wouldLoop(assetId, hostId)) {
    return { error: "These two items are already connected the other way." }
  }

  try {
    await transaction(async (tx) => {
      const host = await getRow<Asset>(TABLES.assets, hostId, tx)
      const item = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (
        !host ||
        !item ||
        isOutOfService(host.status) ||
        isOutOfService(item.status) ||
        host.archivedAt ||
        item.archivedAt
      ) {
        throw new Rejected(
          "Retired, disposed and archived assets can't be connected."
        )
      }
      await createRow(
        TABLES.assetLinks,
        {
          assetId,
          hostId,
          linkedBy: user.id,
          linkedAt: new Date().toISOString(),
        },
        { transactionId: tx }
      )
      // Also makes two people connecting the same item conflict.
      await updateRow(
        TABLES.assets,
        assetId,
        { locationId: host.locationId },
        tx
      )
      if (host.assignedUserId && canBeAssigned(item)) {
        await giveAsset(assetId, host.assignedUserId, user.id, tx)
      }
      await audit(
        {
          actorId: user.id,
          action: "asset.connect",
          entityType: "asset",
          entityId: assetId,
          details: `host=${hostId}`,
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

/**
 * Removes a connection, keeping it in the history. If the item was held by the
 * host's user, it can go back to the store at the same time.
 */
export async function disconnectAsset(
  linkId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("assets:edit")
  if (!isRowId(linkId)) return { error: "Unknown connection." }
  const found = await getRow<AssetLink>(TABLES.assetLinks, linkId)
  if (!found) return { error: "Unknown connection." }
  const open = await openAssignments([found.assetId])

  try {
    await transaction(async (tx) => {
      const link = await getRow<AssetLink>(TABLES.assetLinks, linkId, tx)
      if (!link || link.unlinkedAt) {
        throw new Rejected("This item is already disconnected.")
      }
      await updateRow(
        TABLES.assetLinks,
        linkId,
        { unlinkedAt: new Date().toISOString() },
        tx
      )
      const host = await getRow<Asset>(TABLES.assets, link.hostId, tx)
      const item = await getRow<Asset>(TABLES.assets, link.assetId, tx)
      if (
        formData.has("returnToStore") &&
        item?.assignedUserId &&
        item.assignedUserId === host?.assignedUserId
      ) {
        await takeBackAsset(item, open, user.id, tx)
      }
      await audit(
        {
          actorId: user.id,
          action: "asset.disconnect",
          entityType: "asset",
          entityId: link.assetId,
          details: `host=${link.hostId}`,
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

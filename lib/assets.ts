import "server-only"

import { Query } from "node-appwrite"

import {
  audit,
  createRow,
  listRows,
  updateRow,
  type Asset,
  type AssetAssignment,
  type AssetLink,
  type DeviceRequest,
} from "@/lib/appwrite/db"
import { TABLES } from "@/lib/itams"

/** Connections that are still in place where this column matches. */
export async function openLinks(column: "assetId" | "hostId", id: string) {
  const { rows } = await listRows<AssetLink>(TABLES.assetLinks, [
    Query.equal(column, id),
    Query.isNull("unlinkedAt"),
    Query.limit(100),
  ])
  return rows
}

export async function openAssignments(assetIds: string[]) {
  if (assetIds.length === 0) return []
  const { rows } = await listRows<AssetAssignment>(TABLES.assetAssignments, [
    Query.equal("assetId", assetIds),
    Query.isNull("returnedAt"),
    Query.limit(500),
  ])
  return rows
}

/** Hands an asset to a user and starts its history entry. */
export async function giveAsset(
  assetId: string,
  userId: string,
  actorId: string,
  tx: string
) {
  await updateRow(
    TABLES.assets,
    assetId,
    { status: "assigned", assignedUserId: userId },
    tx
  )
  await createRow(
    TABLES.assetAssignments,
    {
      assetId,
      userId,
      assignedBy: actorId,
      assignedAt: new Date().toISOString(),
    },
    { transactionId: tx }
  )
  await audit(
    {
      actorId,
      action: "asset.assign",
      entityType: "asset",
      entityId: assetId,
      details: `user=${userId}`,
    },
    tx
  )
}

/** The holder's return requests that are waiting for the store. */
async function openReturns(assetId: string) {
  const { rows } = await listRows<DeviceRequest>(TABLES.requests, [
    Query.equal("assetId", assetId),
    Query.equal("kind", "return"),
    Query.equal("status", "pending"),
  ])
  return rows
}

/**
 * Takes an asset back from its holder and closes any return request for it. An asset under repair or missing keeps
 * that status.
 */
export async function takeBackAsset(
  asset: Asset,
  open: AssetAssignment[],
  actorId: string,
  tx: string
) {
  await updateRow(
    TABLES.assets,
    asset.$id,
    {
      status: asset.status === "assigned" ? "available" : asset.status,
      assignedUserId: null,
    },
    tx
  )
  for (const request of await openReturns(asset.$id)) {
    await updateRow(
      TABLES.requests,
      request.$id,
      { status: "completed", handledBy: actorId },
      tx
    )
  }
  for (const assignment of open.filter((a) => a.assetId === asset.$id)) {
    await updateRow(
      TABLES.assetAssignments,
      assignment.$id,
      { returnedAt: new Date().toISOString() },
      tx
    )
  }
  await audit(
    {
      actorId,
      action: "asset.return",
      entityType: "asset",
      entityId: asset.$id,
      details: `user=${asset.assignedUserId}`,
    },
    tx
  )
}

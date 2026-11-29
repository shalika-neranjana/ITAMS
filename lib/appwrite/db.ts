import "server-only"

import { ID, Query, type Models } from "node-appwrite"

import { createAdminClient, isAppwriteError } from "@/lib/appwrite/server"
import type { TypeKey } from "@/lib/catalog"
import {
  DATABASE_ID,
  TABLES,
  type AssetCondition,
  type AssetStatus,
  type FileKind,
  type IpStatus,
  type RequestKind,
  type RequestStatus,
} from "@/lib/itams"

/** A location, brand or supplier. */
export type Named = Models.Row & { name: string }

export type Setting = Models.Row & { value: string | null }

export type AuditLog = Models.Row & {
  actorId: string
  action: string
  entityType: string
  entityId: string
  details: string | null
}

export type DeviceRequest = Models.Row & {
  userId: string
  kind: RequestKind
  status: RequestStatus
  /** The type asked for, on new and replacement requests. */
  type: TypeKey | null
  /** The user's current device, on replacements, faults and returns. */
  assetId: string | null
  /** The device reserved to satisfy a request. */
  issueAssetId: string | null
  reason: string
  /** The latest reply from whoever handled it. */
  note: string | null
  handledBy: string | null
}

export type Notification = Models.Row & {
  userId: string
  title: string
  body: string
  link: string
  readAt: string | null
}

export type Profile = Models.Row & {
  name: string
  email: string
  locationId: string
}

export type Asset = Models.Row & {
  assetTag: string
  type: TypeKey
  brand: string
  model: string
  serialNo: string | null
  status: AssetStatus
  condition: AssetCondition | null
  locationId: string
  assignedUserId: string | null
  purchaseDate: string | null
  purchasePrice: number | null
  supplier: string | null
  warrantyEnd: string | null
  remarks: string | null
  /** JSON of the type-specific fields. */
  specs: string | null
  /** The open request this device is reserved for. */
  requestId: string | null
  /** Archived devices are hidden but keep their history. */
  archivedAt: string | null
}

export type AssetLink = Models.Row & {
  assetId: string
  hostId: string
  linkedBy: string
  linkedAt: string
  unlinkedAt: string | null
}

export type AssetFile = Models.Row & {
  assetId: string
  fileId: string
  name: string
  kind: FileKind
  size: number
  uploadedBy: string
}

export type StockItem = Models.Row & {
  type: TypeKey
  brand: string | null
  model: string | null
  specs: string | null
  quantity: number
  locationId: string
  remarks: string | null
}

export type StockMovement = Models.Row & {
  itemId: string
  change: number
  balance: number
  reason: string
  actorId: string
}

export type AssetAssignment = Models.Row & {
  assetId: string
  userId: string
  assignedBy: string
  assignedAt: string
  returnedAt: string | null
}

export type IpAddress = Models.Row & {
  ip: string
  subnet: string
  gateway: string
  status: IpStatus
  assetId: string | null
}

type Table = (typeof TABLES)[keyof typeof TABLES]

export async function getRow<Row extends Models.Row>(
  tableId: Table,
  rowId: string,
  transactionId?: string
): Promise<Row | null> {
  try {
    return await createAdminClient().tablesDB.getRow<Row>({
      databaseId: DATABASE_ID,
      tableId,
      rowId,
      transactionId,
    })
  } catch (error) {
    if (isAppwriteError(error, 404)) return null
    throw error
  }
}

export function listRows<Row extends Models.Row>(
  tableId: Table,
  queries: string[] = []
) {
  return createAdminClient().tablesDB.listRows<Row>({
    databaseId: DATABASE_ID,
    tableId,
    queries,
  })
}

/** Every matching row, fetched in pages. For small lookup lists. */
export async function listAllRows<Row extends Models.Row>(
  tableId: Table,
  queries: string[] = []
) {
  const rows: Row[] = []
  let cursor: string | undefined
  for (;;) {
    const page = await listRows<Row>(tableId, [
      ...queries,
      Query.limit(500),
      ...(cursor ? [Query.cursorAfter(cursor)] : []),
    ])
    rows.push(...page.rows)
    if (page.rows.length < 500) return rows
    cursor = page.rows[page.rows.length - 1].$id
  }
}

export function createRow(
  tableId: Table,
  data: Record<string, unknown>,
  options: { rowId?: string; transactionId?: string } = {}
) {
  return createAdminClient().tablesDB.createRow({
    databaseId: DATABASE_ID,
    tableId,
    rowId: options.rowId ?? ID.unique(),
    data,
    transactionId: options.transactionId,
  })
}

export function updateRow(
  tableId: Table,
  rowId: string,
  data: Record<string, unknown>,
  transactionId?: string
) {
  return createAdminClient().tablesDB.updateRow({
    databaseId: DATABASE_ID,
    tableId,
    rowId,
    data,
    transactionId,
  })
}

export function deleteRow(tableId: Table, rowId: string) {
  return createAdminClient().tablesDB.deleteRow({
    databaseId: DATABASE_ID,
    tableId,
    rowId,
  })
}

/** Throw inside a transaction to cancel it and show the message to the user. */
export class Rejected extends Error {}

/** Applies all writes made with the transaction ID together, or none. */
export async function transaction(
  work: (transactionId: string) => Promise<void>
) {
  const { tablesDB } = createAdminClient()
  const { $id: transactionId } = await tablesDB.createTransaction()
  try {
    await work(transactionId)
    await tablesDB.updateTransaction({ transactionId, commit: true })
  } catch (error) {
    // The original error matters more than a failed rollback.
    await tablesDB
      .updateTransaction({ transactionId, rollback: true })
      .catch(() => {})
    throw error
  }
}

export function audit(
  entry: {
    actorId: string
    action: string
    entityType:
      | "user"
      | "asset"
      | "ip"
      | "stock"
      | "request"
      | "location"
      | "brand"
      | "supplier"
      | "setting"
    entityId: string
    details?: string
  },
  transactionId?: string
) {
  return createRow(TABLES.auditLogs, entry, { transactionId })
}

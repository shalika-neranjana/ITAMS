"use server"

import { revalidatePath } from "next/cache"
import { ID } from "node-appwrite"
import { z } from "zod"

import {
  audit,
  createRow,
  getRow,
  Rejected,
  transaction,
  updateRow,
  type Asset,
  type DeviceRequest,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import { requireUser } from "@/lib/auth/user"
import { typeKeys, TYPES } from "@/lib/catalog"
import { field, isRowId, parseForm, type ActionState } from "@/lib/forms"
import { REQUEST_KINDS, TABLES, type RequestKind } from "@/lib/itams"
import { getDisabledTypes } from "@/lib/lookups"
import { notifyRole } from "@/lib/notify"
import { CHANGED, openRequestsFor } from "@/lib/requests"

const reason = field("a reason", 1000)

/** Asks the store for a new device. */
export async function requestDevice(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireUser()
  const disabled = await getDisabledTypes()
  const types = typeKeys("individual").filter((t) => !disabled.includes(t))
  const { data, error } = parseForm(
    z.object({
      type: z.enum(types as [string, ...string[]], "Choose a device type."),
      reason,
    }),
    formData
  )
  if (error !== undefined) return { error }

  const id = ID.unique()
  await transaction(async (tx) => {
    await createRow(
      TABLES.requests,
      { ...data, userId: user.id, kind: "new", status: "pending" },
      { rowId: id, transactionId: tx }
    )
    await audit(
      {
        actorId: user.id,
        action: "request.create",
        entityType: "request",
        entityId: id,
        details: `kind=new type=${data.type}`,
      },
      tx
    )
  })

  const label = TYPES[data.type as keyof typeof TYPES].label
  await notifyRole("STORE_MANAGER", {
    title: "New device request",
    body: `${user.name} asked for: ${label}.`,
    link: "/requests",
  })

  revalidatePath("/", "layout")
  return { message: "Sent to the store." }
}

type DeviceKind = Exclude<RequestKind, "new">

/**
 * A replacement, fault report or return for a device the user holds. Faults go
 * to IT; the others go to the store.
 */
export async function requestForDevice(
  kind: DeviceKind,
  assetId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requireUser()
  // Server action arguments come from the browser, so check them.
  if (!["replacement", "fault", "return"].includes(kind) || !isRowId(assetId)) {
    return { error: "Unknown request." }
  }
  const { data, error } = parseForm(z.object({ reason }), formData)
  if (error !== undefined) return { error }
  if ((await openRequestsFor(assetId)).some((r) => r.kind === kind)) {
    return { error: "You already have an open request like this." }
  }

  const id = ID.unique()
  let tag = ""
  try {
    await transaction(async (tx) => {
      const asset = await getRow<Asset>(TABLES.assets, assetId, tx)
      if (!asset || asset.assignedUserId !== user.id) {
        throw new Rejected("This device isn't assigned to you.")
      }
      tag = asset.assetTag
      // Writing the asset makes two identical requests conflict.
      await updateRow(
        TABLES.assets,
        assetId,
        kind === "fault"
          ? { condition: "faulty" }
          : { assignedUserId: user.id },
        tx
      )
      await createRow(
        TABLES.requests,
        {
          userId: user.id,
          kind,
          status: "pending",
          type: kind === "replacement" ? asset.type : null,
          assetId,
          reason: data.reason,
        },
        { rowId: id, transactionId: tx }
      )
      await audit(
        {
          actorId: user.id,
          action: "request.create",
          entityType: "request",
          entityId: id,
          details: `kind=${kind} asset=${assetId}`,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  await notifyRole(kind === "fault" ? "MANAGER" : "STORE_MANAGER", {
    title: `${REQUEST_KINDS[kind]}: ${tag}`,
    body: `${user.name}: ${data.reason}`,
    link:
      kind === "fault"
        ? "/tasks"
        : kind === "return"
          ? "/returns"
          : "/requests",
  })

  revalidatePath("/", "layout")
  return { message: "Sent." }
}

/** Withdraws the user's own request while nobody has acted on it. */
export async function cancelRequest(requestId: string): Promise<ActionState> {
  const user = await requireUser()
  if (!isRowId(requestId)) return { error: "Unknown request." }

  try {
    await transaction(async (tx) => {
      const request = await getRow<DeviceRequest>(
        TABLES.requests,
        requestId,
        tx
      )
      if (!request || request.userId !== user.id) {
        throw new Rejected("Unknown request.")
      }
      if (request.status !== "pending") {
        throw new Rejected("This request is already being handled.")
      }
      await updateRow(TABLES.requests, requestId, { status: "cancelled" }, tx)
      await audit(
        {
          actorId: user.id,
          action: "request.cancel",
          entityType: "request",
          entityId: requestId,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/", "layout")
  return {}
}

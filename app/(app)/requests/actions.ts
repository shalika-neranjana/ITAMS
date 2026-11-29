"use server"

import { revalidatePath } from "next/cache"

import {
  audit,
  getRow,
  Rejected,
  transaction,
  updateRow,
  type Asset,
  type DeviceRequest,
  type Profile,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import { giveAsset, openAssignments, takeBackAsset } from "@/lib/assets"
import { requirePermission } from "@/lib/auth/user"
import {
  isRowId,
  oneOf,
  optionalText,
  parseForm,
  type ActionState,
} from "@/lib/forms"
import {
  ASSET_CONDITIONS,
  canBeAssigned,
  OPEN_STATUSES,
  TABLES,
} from "@/lib/itams"
import { notify, notifyRole } from "@/lib/notify"
import { CHANGED, deviceName } from "@/lib/requests"
import { z } from "zod"

const note = optionalText("Note", 1000)

/** Runs a change, turning expected failures into a message. */
async function save(work: (tx: string) => Promise<void>) {
  try {
    await transaction(work)
  } catch (cause) {
    if (cause instanceof Rejected) return cause.message
    if (isAppwriteError(cause, 409)) return CHANGED
    throw cause
  }
}

/** The request, if it is for a device and in one of these states. */
async function deviceRequest(
  id: string,
  states: DeviceRequest["status"][],
  tx: string
) {
  const request = await getRow<DeviceRequest>(TABLES.requests, id, tx)
  if (
    !request ||
    (request.kind !== "new" && request.kind !== "replacement") ||
    !states.includes(request.status)
  ) {
    throw new Rejected(CHANGED)
  }
  return request
}

/**
 * Approves a request and reserves a device for it. A device that needs setting
 * up goes to IT first; otherwise the user can collect it.
 */
export async function approveRequest(
  requestId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("requests:handle")
  const { data, error } = parseForm(
    z.object({
      assetId: z
        .string()
        .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/, "Choose a device."),
      note,
    }),
    formData
  )
  if (error !== undefined) return { error }
  if (!isRowId(requestId)) return { error: "Unknown request." }
  const setup = formData.has("needsSetup")

  let userId = ""
  let device = ""
  const failed = await save(async (tx) => {
    const request = await deviceRequest(requestId, ["pending"], tx)
    const asset = await getRow<Asset>(TABLES.assets, data.assetId, tx)
    if (
      !asset ||
      asset.status !== "available" ||
      !canBeAssigned(asset) ||
      (request.type && asset.type !== request.type)
    ) {
      throw new Rejected("That device is no longer available.")
    }
    userId = request.userId
    device = deviceName(asset)
    await updateRow(
      TABLES.assets,
      asset.$id,
      { status: "reserved", requestId },
      tx
    )
    await updateRow(
      TABLES.requests,
      requestId,
      {
        status: setup ? "configuring" : "ready",
        issueAssetId: asset.$id,
        note: data.note,
        handledBy: user.id,
      },
      tx
    )
    await audit(
      {
        actorId: user.id,
        action: "asset.reserve",
        entityType: "asset",
        entityId: asset.$id,
        details: `user=${request.userId}`,
      },
      tx
    )
    if (setup) {
      await audit(
        {
          actorId: user.id,
          action: "asset.transfer",
          entityType: "asset",
          entityId: asset.$id,
          details: `user=${request.userId}`,
        },
        tx
      )
    }
  })
  if (failed) return { error: failed }

  await notify([userId], {
    title: setup ? "Request approved" : "Ready to collect",
    body: setup
      ? `${device} is being set up by IT.`
      : `Collect ${device} from the store.`,
    link: "/my-requests",
  })
  if (setup) {
    await notifyRole("MANAGER", {
      title: "Device to set up",
      body: `${device} was sent to IT for configuration.`,
      link: "/tasks",
    })
  }

  revalidatePath("/", "layout")
  return {}
}

/** Declines a request, releasing any device reserved for it. */
export async function declineRequest(
  requestId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("requests:handle")
  const { data, error } = parseForm(
    z.object({
      note: z.string().trim().min(1, "Say why.").max(1000, "Note is too long."),
    }),
    formData
  )
  if (error !== undefined) return { error }
  if (!isRowId(requestId)) return { error: "Unknown request." }

  let userId = ""
  const failed = await save(async (tx) => {
    const request = await deviceRequest(requestId, OPEN_STATUSES, tx)
    userId = request.userId
    if (request.issueAssetId) {
      const asset = await getRow<Asset>(TABLES.assets, request.issueAssetId, tx)
      if (asset?.requestId === requestId) {
        await updateRow(
          TABLES.assets,
          asset.$id,
          { status: "available", requestId: null },
          tx
        )
        await audit(
          {
            actorId: user.id,
            action: "asset.release",
            entityType: "asset",
            entityId: asset.$id,
            details: `user=${request.userId}`,
          },
          tx
        )
      }
    }
    await updateRow(
      TABLES.requests,
      requestId,
      { status: "declined", note: data.note, handledBy: user.id },
      tx
    )
    await audit(
      {
        actorId: user.id,
        action: "request.decline",
        entityType: "request",
        entityId: requestId,
      },
      tx
    )
  })
  if (failed) return { error: failed }

  await notify([userId], {
    title: "Request declined",
    body: data.note,
    link: "/my-requests",
  })

  revalidatePath("/", "layout")
  return {}
}

/** Hands the reserved device to the requester. */
export async function issueRequest(requestId: string): Promise<ActionState> {
  const user = await requirePermission("requests:handle")
  if (!isRowId(requestId)) return { error: "Unknown request." }

  let userId = ""
  let device = ""
  let replaced = false
  const failed = await save(async (tx) => {
    const request = await deviceRequest(requestId, ["ready"], tx)
    const asset = request.issueAssetId
      ? await getRow<Asset>(TABLES.assets, request.issueAssetId, tx)
      : null
    if (
      !asset ||
      asset.requestId !== requestId ||
      asset.assignedUserId ||
      asset.status !== "reserved"
    ) {
      throw new Rejected("The reserved device can't be issued.")
    }
    const profile = await getRow<Profile>(TABLES.profiles, request.userId, tx)
    if (!profile) throw new Rejected("Unknown user.")
    userId = request.userId
    device = deviceName(asset)
    replaced = request.kind === "replacement"
    await giveAsset(asset.$id, request.userId, user.id, tx)
    await updateRow(
      TABLES.assets,
      asset.$id,
      { requestId: null, locationId: profile.locationId },
      tx
    )
    await updateRow(
      TABLES.requests,
      requestId,
      { status: "completed", handledBy: user.id },
      tx
    )
  })
  if (failed) return { error: failed }

  await notify([userId], {
    title: "Device issued",
    body: replaced
      ? `${device} is now assigned to you. Please return the device it replaces.`
      : `${device} is now assigned to you.`,
    link: "/my-devices",
  })

  revalidatePath("/", "layout")
  return {}
}

/**
 * Confirms the store has the returned device in hand, which ends the user's
 * assignment.
 */
export async function receiveReturn(
  requestId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("requests:handle")
  const { data, error } = parseForm(
    z.object({
      condition: oneOf(ASSET_CONDITIONS, "Choose the condition."),
      note,
    }),
    formData
  )
  if (error !== undefined) return { error }
  const found = isRowId(requestId)
    ? await getRow<DeviceRequest>(TABLES.requests, requestId)
    : null
  if (!found?.assetId) return { error: "Unknown return." }
  const open = await openAssignments([found.assetId])

  let userId = ""
  let device = ""
  const failed = await save(async (tx) => {
    const request = await getRow<DeviceRequest>(TABLES.requests, requestId, tx)
    if (
      !request?.assetId ||
      request.kind !== "return" ||
      request.status !== "pending"
    ) {
      throw new Rejected(CHANGED)
    }
    const asset = await getRow<Asset>(TABLES.assets, request.assetId, tx)
    if (!asset || asset.assignedUserId !== request.userId) {
      throw new Rejected("This device is no longer assigned to that user.")
    }
    userId = request.userId
    device = deviceName(asset)
    // Also marks the return request completed.
    await takeBackAsset(asset, open, user.id, tx)
    const damaged =
      data.condition === "faulty" || data.condition === "beyond_repair"
    await updateRow(
      TABLES.assets,
      asset.$id,
      {
        condition: data.condition,
        ...(damaged && asset.status === "assigned"
          ? { status: "under_repair" }
          : {}),
      },
      tx
    )
    await updateRow(TABLES.requests, requestId, { note: data.note }, tx)
  })
  if (failed) return { error: failed }

  await notify([userId], {
    title: "Return received",
    body: `The store received ${device}. It is no longer assigned to you.`,
    link: "/my-returns",
  })

  revalidatePath("/", "layout")
  return {}
}

/** Used by IT when a reserved device has been configured. */
export async function completeSetup(
  requestId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("tasks:handle")
  const { data, error } = parseForm(z.object({ note }), formData)
  if (error !== undefined) return { error }
  if (!isRowId(requestId)) return { error: "Unknown request." }

  let userId = ""
  let device = ""
  const failed = await save(async (tx) => {
    const request = await deviceRequest(requestId, ["configuring"], tx)
    const asset = request.issueAssetId
      ? await getRow<Asset>(TABLES.assets, request.issueAssetId, tx)
      : null
    if (!asset || asset.requestId !== requestId) {
      throw new Rejected(CHANGED)
    }
    userId = request.userId
    device = deviceName(asset)
    await updateRow(
      TABLES.requests,
      requestId,
      { status: "ready", note: data.note, handledBy: user.id },
      tx
    )
    await audit(
      {
        actorId: user.id,
        action: "request.configured",
        entityType: "request",
        entityId: requestId,
        details: `asset=${asset.$id}`,
      },
      tx
    )
  })
  if (failed) return { error: failed }

  await notify([userId], {
    title: "Ready to collect",
    body: `${device} is set up. Collect it from the store.`,
    link: "/my-requests",
  })
  await notifyRole("STORE_MANAGER", {
    title: "Device ready to issue",
    body: `IT finished setting up ${device}.`,
    link: "/requests",
  })

  revalidatePath("/", "layout")
  return {}
}

/** Records progress on a fault report, or closes it. */
export async function handleFault(
  requestId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("tasks:handle")
  const { data, error } = parseForm(
    z.object({
      outcome: z.enum(["repairing", "resolved"], "Choose an outcome."),
      condition: oneOf(ASSET_CONDITIONS, "Choose the condition."),
      note: z
        .string()
        .trim()
        .min(1, "Say what was done.")
        .max(1000, "Note is too long."),
    }),
    formData
  )
  if (error !== undefined) return { error }
  if (!isRowId(requestId)) return { error: "Unknown report." }
  const done = data.outcome === "resolved"

  let userId = ""
  let tag = ""
  const failed = await save(async (tx) => {
    const request = await getRow<DeviceRequest>(TABLES.requests, requestId, tx)
    if (
      !request?.assetId ||
      request.kind !== "fault" ||
      request.status !== "pending"
    ) {
      throw new Rejected(CHANGED)
    }
    const asset = await getRow<Asset>(TABLES.assets, request.assetId, tx)
    if (!asset) throw new Rejected("Unknown asset.")
    userId = request.userId
    tag = asset.assetTag
    // A reserved, retired or missing device keeps its status.
    const status = !done
      ? ["assigned", "available"].includes(asset.status) && !asset.requestId
        ? "under_repair"
        : asset.status
      : asset.status === "under_repair"
        ? asset.assignedUserId
          ? "assigned"
          : "available"
        : asset.status
    await updateRow(
      TABLES.assets,
      asset.$id,
      { status, condition: data.condition },
      tx
    )
    await updateRow(
      TABLES.requests,
      requestId,
      {
        status: done ? "completed" : "pending",
        note: data.note,
        handledBy: user.id,
      },
      tx
    )
    await audit(
      {
        actorId: user.id,
        action: done ? "request.fault.resolve" : "request.fault.repair",
        entityType: "request",
        entityId: requestId,
        details: `asset=${asset.$id} condition=${data.condition}`,
      },
      tx
    )
  })
  if (failed) return { error: failed }

  await notify([userId], {
    title: done ? `Fault resolved: ${tag}` : `Under repair: ${tag}`,
    body: data.note,
    link: "/my-requests",
  })

  revalidatePath("/", "layout")
  return { message: "Saved." }
}

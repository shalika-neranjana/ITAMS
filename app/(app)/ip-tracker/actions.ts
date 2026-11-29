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
  type IpAddress,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { parseForm, rowId, type ActionState } from "@/lib/forms"
import { TABLES, type IpStatus } from "@/lib/itams"

const CHANGED =
  "This address was changed by someone else. Reload and try again."

const address = z
  .string()
  .trim()
  .pipe(z.ipv4("Enter an IPv4 address, such as 192.168.1.10."))

/** A mask is a run of 1 bits followed by 0 bits. */
const subnetMask = address.refine((value) => {
  const bits = value
    .split(".")
    .map((part) => Number(part).toString(2).padStart(8, "0"))
    .join("")
  return /^1+0*$/.test(bits)
}, "Enter a subnet mask, such as 255.255.255.0.")

export async function addIp(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("ip:manage")
  const { data, error } = parseForm(
    z.object({
      ip: address,
      subnet: subnetMask,
      gateway: address,
      status: z.enum(["free", "reserved"]),
    }),
    formData
  )
  if (error !== undefined) return { error }

  const id = ID.unique()
  try {
    await transaction(async (tx) => {
      await createRow(TABLES.ipAddresses, data, {
        rowId: id,
        transactionId: tx,
      })
      await audit(
        {
          actorId: user.id,
          action: "ip.create",
          entityType: "ip",
          entityId: id,
          details: data.ip,
        },
        tx
      )
    })
  } catch (cause) {
    if (isAppwriteError(cause, 409)) {
      return { error: `${data.ip} is already in the register.` }
    }
    throw cause
  }

  revalidatePath("/ip-tracker")
  return { message: `Added ${data.ip}.` }
}

/** Moves an address from one of the expected statuses to a new state. */
async function changeIp(
  ipId: string,
  from: IpStatus[],
  to: { status: IpStatus; assetId: string | null },
  action: string
): Promise<ActionState> {
  const user = await requirePermission("ip:manage")
  if (!rowId.safeParse(ipId).success) return { error: "Unknown address." }

  try {
    await transaction(async (tx) => {
      const ip = await getRow<IpAddress>(TABLES.ipAddresses, ipId, tx)
      if (!ip || !from.includes(ip.status)) {
        throw new Rejected(CHANGED)
      }
      if (to.assetId) {
        const asset = await getRow<Asset>(TABLES.assets, to.assetId, tx)
        if (!asset || asset.status === "disposed") {
          throw new Rejected("Choose a device that is not disposed.")
        }
      }
      await updateRow(TABLES.ipAddresses, ipId, to, tx)
      await audit(
        {
          actorId: user.id,
          action,
          entityType: "ip",
          entityId: ipId,
          details: `${ip.ip} asset=${to.assetId ?? ip.assetId ?? "none"}`,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) return { error: CHANGED }
    throw cause
  }

  revalidatePath("/ip-tracker")
  return {}
}

export async function assignIp(
  ipId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requirePermission("ip:manage")
  const assetId = rowId.safeParse(formData.get("assetId"))
  if (!assetId.success) return { error: "Choose a device." }
  return changeIp(
    ipId,
    ["free"],
    { status: "assigned", assetId: assetId.data },
    "ip.assign"
  )
}

export async function releaseIp(ipId: string): Promise<ActionState> {
  return changeIp(
    ipId,
    ["assigned", "reserved"],
    { status: "free", assetId: null },
    "ip.release"
  )
}

export async function reserveIp(ipId: string): Promise<ActionState> {
  return changeIp(
    ipId,
    ["free"],
    { status: "reserved", assetId: null },
    "ip.reserve"
  )
}

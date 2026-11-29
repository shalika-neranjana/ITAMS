"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { ID } from "node-appwrite"
import { z } from "zod"

import {
  audit,
  createRow,
  getRow,
  Rejected,
  transaction,
  updateRow,
  type StockItem,
} from "@/lib/appwrite/db"
import { isAppwriteError } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { typeKeys, type TypeKey } from "@/lib/catalog"
import {
  field,
  isRowId,
  optionalText,
  parseForm,
  type ActionState,
} from "@/lib/forms"
import { TABLES } from "@/lib/itams"
import { getBrands, getDisabledTypes, getLocations } from "@/lib/lookups"
import { parseSpecs } from "@/lib/specs"

const MAX_QUANTITY = 1_000_000

const quantity = (minimum: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number.")
    .transform(Number)
    .pipe(
      z
        .number()
        .min(minimum, `Enter at least ${minimum}.`)
        .max(MAX_QUANTITY, "That quantity is too large.")
    )

const itemSchema = z.object({
  type: z.enum(
    typeKeys("quantity") as [TypeKey, ...TypeKey[]],
    "Choose a type."
  ),
  brand: optionalText("Brand", 64),
  model: optionalText("Description", 128),
  locationId: field("a location", 36),
  remarks: optionalText("Remarks", 2000),
})

async function parseItem(formData: FormData, current?: StockItem) {
  const { data, error } = parseForm(itemSchema, formData)
  if (error !== undefined) return { error }
  const [locations, brands, disabled] = await Promise.all([
    getLocations(),
    getBrands(),
    getDisabledTypes(),
  ])
  if (!Object.hasOwn(locations, data.locationId)) {
    return { error: "Choose a location." }
  }
  if (
    data.brand &&
    data.brand !== current?.brand &&
    !brands.includes(data.brand)
  ) {
    return { error: "Choose a brand from the list." }
  }
  if (data.type !== current?.type && disabled.includes(data.type)) {
    return { error: "That type is switched off." }
  }
  const { specs, error: specError } = parseSpecs(data.type, formData)
  if (specError !== undefined) return { error: specError }
  return { data: { ...data, specs } }
}

export async function createStockItem(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("stock:manage")
  const { data, error } = await parseItem(formData)
  if (!data) return { error }
  const opening = quantity(0).safeParse(formData.get("quantity"))
  if (!opening.success) return { error: opening.error.issues[0].message }

  const id = ID.unique()
  await transaction(async (tx) => {
    await createRow(
      TABLES.stockItems,
      { ...data, quantity: opening.data },
      { rowId: id, transactionId: tx }
    )
    await createRow(
      TABLES.stockMovements,
      {
        itemId: id,
        change: opening.data,
        balance: opening.data,
        reason: "Opening quantity",
        actorId: user.id,
      },
      { transactionId: tx }
    )
    await audit(
      {
        actorId: user.id,
        action: "stock.create",
        entityType: "stock",
        entityId: id,
      },
      tx
    )
  })

  revalidatePath("/inventory/bulk")
  redirect(`/inventory/bulk/${id}`)
}

export async function updateStockItem(
  itemId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("stock:manage")
  const current = isRowId(itemId)
    ? await getRow<StockItem>(TABLES.stockItems, itemId)
    : null
  if (!current) return { error: "Unknown item." }
  const { data, error } = await parseItem(formData, current)
  if (!data) return { error }

  // The quantity changes only through receive and issue, which keep history.
  await transaction(async (tx) => {
    await updateRow(TABLES.stockItems, itemId, data, tx)
    await audit(
      {
        actorId: user.id,
        action: "stock.update",
        entityType: "stock",
        entityId: itemId,
      },
      tx
    )
  })

  revalidatePath("/inventory/bulk")
  return { message: "Saved." }
}

export async function moveStock(
  itemId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("stock:manage")
  if (!isRowId(itemId)) return { error: "Unknown item." }
  const { data, error } = parseForm(
    z.object({
      direction: z.enum(["receive", "issue"], "Choose receive or issue."),
      amount: quantity(1),
      reason: field("a reason or reference", 256),
    }),
    formData
  )
  if (error !== undefined) return { error }
  const change = data.direction === "receive" ? data.amount : -data.amount

  try {
    await transaction(async (tx) => {
      const item = await getRow<StockItem>(TABLES.stockItems, itemId, tx)
      if (!item) throw new Rejected("Unknown item.")
      const balance = item.quantity + change
      if (balance < 0) {
        throw new Rejected(`Only ${item.quantity} in stock.`)
      }
      if (balance > MAX_QUANTITY) {
        throw new Rejected("That quantity is too large.")
      }
      await updateRow(TABLES.stockItems, itemId, { quantity: balance }, tx)
      await createRow(
        TABLES.stockMovements,
        { itemId, change, balance, reason: data.reason, actorId: user.id },
        { transactionId: tx }
      )
      await audit(
        {
          actorId: user.id,
          action: `stock.${data.direction}`,
          entityType: "stock",
          entityId: itemId,
          details: `change=${change} balance=${balance}`,
        },
        tx
      )
    })
  } catch (cause) {
    if (cause instanceof Rejected) return { error: cause.message }
    if (isAppwriteError(cause, 409)) {
      return { error: "The quantity just changed. Check it and try again." }
    }
    throw cause
  }

  revalidatePath("/inventory/bulk")
  return { message: "Recorded." }
}

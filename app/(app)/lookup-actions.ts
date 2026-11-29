"use server"

import { revalidatePath } from "next/cache"
import { ID, Query } from "node-appwrite"

import {
  audit,
  createRow,
  deleteRow,
  getRow,
  listAllRows,
  listRows,
  transaction,
  updateRow,
  type Named,
} from "@/lib/appwrite/db"
import { createAdminClient, isAppwriteError } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { field, isRowId, type ActionState } from "@/lib/forms"
import { DATABASE_ID } from "@/lib/itams"
import { LOOKUP_LISTS, type LookupList } from "@/lib/lookup-lists"

/** Checks the caller and the arguments, which come from the browser. */
async function authorize(list: LookupList) {
  const user = await requirePermission("system:manage")
  if (!Object.hasOwn(LOOKUP_LISTS, list)) throw new Error("Unknown list")
  return { user, config: LOOKUP_LISTS[list] }
}

/** A valid name that no other entry uses, ignoring case. */
async function newName(list: LookupList, formData: FormData, ownId?: string) {
  const { table, noun, max } = LOOKUP_LISTS[list]
  const parsed = field(`a ${noun} name`, max).safeParse(formData.get("name"))
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const name = parsed.data
  const taken = (await listAllRows<Named>(table)).some(
    (row) => row.$id !== ownId && row.name.toLowerCase() === name.toLowerCase()
  )
  if (taken) return { error: `That ${noun} is already listed.` }
  return { name }
}

export async function addEntry(
  list: LookupList,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, config } = await authorize(list)
  const { name, error } = await newName(list, formData)
  if (name === undefined) return { error }

  const id = ID.unique()
  try {
    await createRow(config.table, { name }, { rowId: id })
  } catch (cause) {
    if (isAppwriteError(cause, 409)) {
      return { error: `That ${config.noun} is already listed.` }
    }
    throw cause
  }
  await audit({
    actorId: user.id,
    action: `${config.noun}.create`,
    entityType: config.noun,
    entityId: id,
    details: name,
  })

  revalidatePath("/", "layout")
  return { message: `Added ${name}.` }
}

export async function renameEntry(
  list: LookupList,
  id: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { user, config } = await authorize(list)
  const entry = isRowId(id) ? await getRow<Named>(config.table, id) : null
  if (!entry) return { error: `Unknown ${config.noun}.` }
  const { name, error } = await newName(list, formData, id)
  if (name === undefined) return { error }
  if (name === entry.name) return { message: "Saved." }

  await transaction(async (tx) => {
    await updateRow(config.table, id, { name }, tx)
    // Records that store the name follow the rename.
    if (config.byName) {
      for (const [tableId, column] of config.usedBy) {
        await createAdminClient().tablesDB.updateRows({
          databaseId: DATABASE_ID,
          tableId,
          data: { [column]: name },
          queries: [Query.equal(column, entry.name)],
          transactionId: tx,
        })
      }
    }
    await audit(
      {
        actorId: user.id,
        action: `${config.noun}.rename`,
        entityType: config.noun,
        entityId: id,
        details: `${entry.name} -> ${name}`,
      },
      tx
    )
  })

  revalidatePath("/", "layout")
  return { message: "Saved." }
}

/** Permanently removes an entry that no record uses. */
export async function deleteEntry(
  list: LookupList,
  id: string
): Promise<ActionState> {
  const { user, config } = await authorize(list)
  const entry = isRowId(id) ? await getRow<Named>(config.table, id) : null
  if (!entry) return { error: `Unknown ${config.noun}.` }

  const value = config.byName ? entry.name : id
  for (const [tableId, column] of config.usedBy) {
    const { total } = await listRows(tableId, [
      Query.equal(column, value),
      Query.limit(1),
    ])
    if (total > 0) {
      return {
        error: `This ${config.noun} is in use, so it can't be deleted.`,
      }
    }
  }

  await deleteRow(config.table, id)
  await audit({
    actorId: user.id,
    action: `${config.noun}.delete`,
    entityType: config.noun,
    entityId: id,
    details: entry.name,
  })

  revalidatePath("/", "layout")
  return {}
}

"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { Query } from "node-appwrite"

import {
  getRow,
  listRows,
  updateRow,
  type Notification,
} from "@/lib/appwrite/db"
import { requireUser } from "@/lib/auth/user"
import { isRowId, type ActionState } from "@/lib/forms"
import { TABLES } from "@/lib/itams"

const markRead = (id: string) =>
  updateRow(TABLES.notifications, id, { readAt: new Date().toISOString() })

/** Marks one of the user's own notifications read, then opens what it's about. */
export async function openNotification(id: string) {
  const user = await requireUser()
  const found = isRowId(id)
    ? await getRow<Notification>(TABLES.notifications, id)
    : null
  if (!found || found.userId !== user.id) redirect("/notifications")
  if (!found.readAt) await markRead(id)
  revalidatePath("/", "layout")
  redirect(found.link)
}

export async function markAllRead(): Promise<ActionState> {
  const user = await requireUser()
  const { rows } = await listRows<Notification>(TABLES.notifications, [
    Query.equal("userId", user.id),
    Query.isNull("readAt"),
    Query.limit(100),
  ])
  await Promise.all(rows.map((row) => markRead(row.$id)))
  revalidatePath("/", "layout")
  return {}
}

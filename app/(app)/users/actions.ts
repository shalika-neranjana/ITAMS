"use server"

import { revalidatePath } from "next/cache"
import { Query } from "node-appwrite"

import { audit, getRow, updateRow } from "@/lib/appwrite/db"
import { createAdminClient } from "@/lib/appwrite/server"
import { requirePermission } from "@/lib/auth/user"
import { isRowId, type ActionState } from "@/lib/forms"
import { ROLE_TEAMS, TABLES, type GrantedRole } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"
import { notify } from "@/lib/notify"

/** Saves a user's location and extra roles. */
export async function updateUser(
  userId: string,
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requirePermission("system:manage")
  if (!isRowId(userId) || !(await getRow(TABLES.profiles, userId))) {
    return { error: "Unknown user." }
  }
  const locationId = String(formData.get("locationId") ?? "")
  if (!Object.hasOwn(await getLocations(), locationId)) {
    return { error: "Choose a location." }
  }
  const wanted = (Object.keys(ROLE_TEAMS) as GrantedRole[]).filter((role) =>
    formData.has(`role_${role}`)
  )
  // Also guarantees there is always an administrator.
  if (userId === admin.id && !wanted.includes("ADMIN")) {
    return { error: "You can't remove your own Administrator role." }
  }

  const { teams, users } = createAdminClient()
  const { memberships } = await users.listMemberships({
    userId,
    queries: [Query.limit(100)],
  })
  let changed = false
  for (const role of Object.keys(ROLE_TEAMS) as GrantedRole[]) {
    const { teamId } = ROLE_TEAMS[role]
    const membership = memberships.find((m) => m.teamId === teamId)
    if (wanted.includes(role) && !membership) {
      await teams.createMembership({ teamId, userId, roles: ["member"] })
      changed = true
    } else if (!wanted.includes(role) && membership) {
      await teams.deleteMembership({ teamId, membershipId: membership.$id })
      changed = true
    }
  }

  await updateRow(TABLES.profiles, userId, { locationId })
  await audit({
    actorId: admin.id,
    action: "user.update",
    entityType: "user",
    entityId: userId,
    details: `roles=${["USER", ...wanted].join(", ")} location=${locationId}`,
  })
  if (changed) {
    await notify([userId], {
      title: "Your access changed",
      body: "An administrator updated your roles.",
      link: "/dashboard",
    })
  }

  revalidatePath("/", "layout")
  return { message: "Saved." }
}

/** Blocks or unblocks sign-in. Records and history are kept. */
export async function setBlocked(
  userId: string,
  blocked: boolean
): Promise<ActionState> {
  const admin = await requirePermission("system:manage")
  if (!isRowId(userId) || !(await getRow(TABLES.profiles, userId))) {
    return { error: "Unknown user." }
  }
  if (userId === admin.id) return { error: "You can't block yourself." }

  const { users } = createAdminClient()
  await users.updateStatus({ userId, status: !blocked })
  if (blocked) await users.deleteSessions({ userId })
  await audit({
    actorId: admin.id,
    action: blocked ? "user.block" : "user.unblock",
    entityType: "user",
    entityId: userId,
  })

  revalidatePath("/users")
  return {}
}

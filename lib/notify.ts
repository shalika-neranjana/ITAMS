import "server-only"

import { Query } from "node-appwrite"

import { createRow } from "@/lib/appwrite/db"
import { createAdminClient } from "@/lib/appwrite/server"
import { ROLE_TEAMS, TABLES, type GrantedRole } from "@/lib/itams"

type Message = { title: string; body: string; link: string }

/**
 * Sends an in-app notification. It runs after the change is saved, so a failure
 * is logged rather than reported as if the change had failed.
 */
export async function notify(userIds: string[], message: Message) {
  try {
    await Promise.all(
      [...new Set(userIds)].map((userId) =>
        createRow(TABLES.notifications, {
          userId,
          title: message.title.slice(0, 128),
          body: message.body.slice(0, 512),
          link: message.link,
        })
      )
    )
  } catch (error) {
    console.error("Could not send notifications", error)
  }
}

async function members(role: GrantedRole) {
  const { memberships } = await createAdminClient().teams.listMemberships({
    teamId: ROLE_TEAMS[role].teamId,
    queries: [Query.limit(100)],
  })
  return memberships.map((m) => m.userId)
}

/** Notifies everyone with the role, or the administrators if nobody has it. */
export async function notifyRole(
  role: Exclude<GrantedRole, "ADMIN">,
  message: Message
) {
  try {
    let userIds = await members(role)
    if (userIds.length === 0) userIds = await members("ADMIN")
    await notify(userIds, message)
  } catch (error) {
    console.error("Could not send notifications", error)
  }
}

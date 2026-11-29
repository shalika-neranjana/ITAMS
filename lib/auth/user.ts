import "server-only"

import { redirect } from "next/navigation"
import { cache } from "react"

import { getRow, type Profile } from "@/lib/appwrite/db"
import {
  createAdminClient,
  createSessionClient,
  isAppwriteError,
} from "@/lib/appwrite/server"
import { getSessionSecret } from "@/lib/auth/session"
import { can, TABLES, type Permission, type Role } from "@/lib/itams"

/** The Appwrite account behind the session cookie, if the session is valid. */
export const getAccount = cache(async () => {
  const secret = await getSessionSecret()
  if (!secret) return null
  try {
    return await createSessionClient(secret).account.get()
  } catch (error) {
    if (isAppwriteError(error, 401)) return null
    throw error
  }
})

/** Team membership is the only source of a user's role. */
async function getRole(userId: string): Promise<Role> {
  const { memberships } = await createAdminClient().users.listMemberships({
    userId,
  })
  const teams = new Set(memberships.map((m) => m.teamId))
  if (teams.has("admin")) return "admin"
  if (teams.has("it")) return "it"
  if (teams.has("store")) return "store"
  return "normal"
}

export const getCurrentUser = cache(async () => {
  const account = await getAccount()
  if (!account) return null
  // Only accounts that finished registration have a profile.
  const profile = await getRow<Profile>(TABLES.profiles, account.$id)
  if (!profile) return null
  return {
    id: account.$id,
    name: profile.name,
    email: profile.email,
    locationId: profile.locationId,
    role: await getRole(account.$id),
  }
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (user) return user
  redirect((await getAccount()) ? "/signup" : "/login")
}

/** Call in every protected page and server action. */
export async function requirePermission(permission: Permission) {
  const user = await requireUser()
  if (!can(user.role, permission)) redirect("/dashboard?denied=1")
  return user
}

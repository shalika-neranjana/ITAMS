// Sets a registered user's roles. Use it to create the first Administrator.
// Everyone has USER; list the extra roles to give, or none to remove them all.
// Run with: pnpm appwrite:role <email> [admin] [manager] [store_manager]
import { ID, Query, TablesDB, Teams, Users } from "node-appwrite"

import { DATABASE_ID, ROLE_TEAMS, TABLES } from "../lib/itams.ts"
import { client } from "./appwrite-client.ts"

const [email, ...requested] = process.argv.slice(2)
const wanted = requested
  .map((role) => role.toUpperCase())
  .filter((role) => role !== "USER")

if (!email || wanted.some((role) => !Object.hasOwn(ROLE_TEAMS, role))) {
  console.error(
    "Usage: pnpm appwrite:role <email> [admin] [manager] [store_manager]"
  )
  process.exit(1)
}

const tablesDB = new TablesDB(client)
const teams = new Teams(client)
const users = new Users(client)

const { rows } = await tablesDB.listRows({
  databaseId: DATABASE_ID,
  tableId: TABLES.profiles,
  queries: [Query.equal("email", email.toLowerCase())],
})
const profile = rows[0]
if (!profile) {
  console.error("No registered user has that email. Sign up in the app first.")
  process.exit(1)
}

const { memberships } = await users.listMemberships({ userId: profile.$id })
for (const [role, { teamId }] of Object.entries(ROLE_TEAMS)) {
  const membership = memberships.find((m) => m.teamId === teamId)
  if (wanted.includes(role) && !membership) {
    await teams.createMembership({
      teamId,
      userId: profile.$id,
      roles: ["member"],
    })
  } else if (!wanted.includes(role) && membership) {
    await teams.deleteMembership({ teamId, membershipId: membership.$id })
  }
}

const roles = ["USER", ...wanted].join(", ")
await tablesDB.createRow({
  databaseId: DATABASE_ID,
  tableId: TABLES.auditLogs,
  rowId: ID.unique(),
  data: {
    actorId: "script",
    action: "role.set",
    entityType: "user",
    entityId: profile.$id,
    details: `roles=${roles}`,
  },
})

console.log(`Roles set to ${roles}.`)

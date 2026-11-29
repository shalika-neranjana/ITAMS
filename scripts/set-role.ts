// Sets a registered user's role. Use it to create the first Admin.
// Run with: pnpm appwrite:role <email> <admin|it|store|normal>
import { ID, Query, TablesDB, Teams, Users } from "node-appwrite"

import { DATABASE_ID, ROLE_TEAMS, TABLES } from "../lib/itams.ts"
import { client } from "./appwrite-client.ts"

const [email, role] = process.argv.slice(2)
const roles = [...Object.keys(ROLE_TEAMS), "normal"]

if (!email || !role || !roles.includes(role)) {
  console.error(`Usage: pnpm appwrite:role <email> <${roles.join("|")}>`)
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

// A user holds exactly one role, so remove other role memberships first.
const { memberships } = await users.listMemberships({ userId: profile.$id })
for (const membership of memberships) {
  if (membership.teamId in ROLE_TEAMS && membership.teamId !== role) {
    await teams.deleteMembership({
      teamId: membership.teamId,
      membershipId: membership.$id,
    })
  }
}

if (role !== "normal" && !memberships.some((m) => m.teamId === role)) {
  await teams.createMembership({
    teamId: role,
    userId: profile.$id,
    roles: ["member"],
  })
}

await tablesDB.createRow({
  databaseId: DATABASE_ID,
  tableId: TABLES.auditLogs,
  rowId: ID.unique(),
  data: {
    actorId: "script",
    action: "role.set",
    entityType: "user",
    entityId: profile.$id,
    details: `role=${role}`,
  },
})

console.log(`Role set to ${role}.`)

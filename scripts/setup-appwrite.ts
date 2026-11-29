// Creates the database, tables, indexes, role teams and divisions.
// Safe to run again: existing items are left as they are.
// Run with: pnpm appwrite:setup
import { TablesDB, TablesDBIndexType, Teams, type Models } from "node-appwrite"

import {
  ASSET_STATUSES,
  ASSET_TYPES,
  DATABASE_ID,
  IP_STATUSES,
  LOCATIONS,
  ROLE_TEAMS,
  TABLES,
} from "../lib/itams.ts"
import { client, ensure } from "./appwrite-client.ts"

const tablesDB = new TablesDB(client)
const teams = new Teams(client)

const text = (key: string, size: number, required = true) => ({
  key,
  type: "varchar",
  size,
  required,
})
const choice = (key: string, options: object) => ({
  key,
  type: "enum",
  elements: Object.keys(options),
  required: true,
})
const date = (key: string, required = false) => ({
  key,
  type: "datetime",
  required,
})

type Index = [column: string, type: "key" | "unique"]

const schema: { id: string; columns: object[]; indexes: Index[] }[] = [
  {
    id: TABLES.locations,
    columns: [text("name", 64)],
    indexes: [["name", "unique"]],
  },
  {
    id: TABLES.profiles,
    columns: [text("name", 128), text("email", 320), text("locationId", 36)],
    indexes: [
      ["email", "unique"],
      ["name", "key"],
    ],
  },
  {
    // NIC numbers live apart from profiles so access can be restricted.
    id: TABLES.profilePrivate,
    columns: [text("nic", 12)],
    indexes: [["nic", "unique"]],
  },
  {
    id: TABLES.assets,
    columns: [
      text("assetTag", 64),
      choice("type", ASSET_TYPES),
      text("brand", 64),
      text("model", 128),
      text("serialNo", 128),
      choice("status", ASSET_STATUSES),
      text("locationId", 36),
      text("assignedUserId", 36, false),
      date("purchaseDate"),
      date("warrantyEnd"),
    ],
    indexes: [
      ["assetTag", "unique"],
      ["type", "key"],
      ["status", "key"],
      ["locationId", "key"],
      ["assignedUserId", "key"],
    ],
  },
  {
    id: TABLES.assetAssignments,
    columns: [
      text("assetId", 36),
      text("userId", 36),
      text("assignedBy", 36),
      date("assignedAt", true),
      date("returnedAt"),
    ],
    indexes: [
      ["assetId", "key"],
      ["userId", "key"],
    ],
  },
  {
    id: TABLES.ipAddresses,
    columns: [
      text("ip", 15),
      text("subnet", 15),
      text("gateway", 15),
      choice("status", IP_STATUSES),
      text("assetId", 36, false),
    ],
    indexes: [
      ["ip", "unique"],
      ["status", "key"],
      ["assetId", "key"],
    ],
  },
  {
    id: TABLES.auditLogs,
    columns: [
      text("actorId", 36),
      text("action", 64),
      text("entityType", 32),
      text("entityId", 36),
      text("details", 1024, false),
    ],
    indexes: [["entityId", "key"]],
  },
]

await ensure(`database ${DATABASE_ID}`, () =>
  tablesDB.create({ databaseId: DATABASE_ID, name: "NIPO ITAMS" })
)

for (const table of schema) {
  // No permissions: only server code with the API key can read or write.
  await ensure(`table ${table.id}`, () =>
    tablesDB.createTable({
      databaseId: DATABASE_ID,
      tableId: table.id,
      name: table.id,
      permissions: [],
      columns: table.columns,
    })
  )

  for (const [column, type] of table.indexes) {
    await ensure(`index ${table.id}.${column}`, () =>
      tablesDB.createIndex({
        databaseId: DATABASE_ID,
        tableId: table.id,
        key: `${column}_${type}`,
        type:
          type === "unique" ? TablesDBIndexType.Unique : TablesDBIndexType.Key,
        columns: [column],
      })
    )
  }
}

for (const [teamId, name] of Object.entries(ROLE_TEAMS)) {
  await ensure(`team ${teamId}`, () => teams.create({ teamId, name }))
}

for (const [rowId, name] of Object.entries(LOCATIONS)) {
  await ensure(`location ${name}`, () =>
    tablesDB.createRow<Models.DefaultRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.locations,
      rowId,
      data: { name },
    })
  )
}

console.log("Appwrite setup complete.")

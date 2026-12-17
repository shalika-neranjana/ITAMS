// Creates or upgrades the database, tables, indexes, file bucket, role teams and
// divisions. Safe to run again. It adds and widens, and never deletes data.
// Run with: pnpm appwrite:setup
import { setTimeout as sleep } from "node:timers/promises"
import {
  ID,
  Query,
  Storage,
  TablesDB,
  TablesDBIndexType,
  Teams,
  type Models,
} from "node-appwrite"

import { TYPES } from "../lib/catalog.ts"
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  BRANCH_RANGES,
  DATABASE_ID,
  DEFAULT_LOCATIONS,
  FILE_BUCKET_ID,
  FILE_EXTENSIONS,
  FILE_KINDS,
  FILE_MAX_BYTES,
  IP_STATUSES,
  REQUEST_KINDS,
  REQUEST_STATUSES,
  ROLE_TEAMS,
  TABLES,
} from "../lib/itams.ts"
import { client, ensure } from "./appwrite-client.ts"

const tablesDB = new TablesDB(client)
const storage = new Storage(client)
const teams = new Teams(client)

type Column = { key: string; required: boolean } & (
  | { type: "varchar"; size: number }
  | { type: "enum"; elements: string[] }
  | { type: "datetime" | "float" | "integer" }
)

const text = (key: string, size: number, required = true): Column => ({
  key,
  type: "varchar",
  size,
  required,
})
const choice = (key: string, options: object, required = true): Column => ({
  key,
  type: "enum",
  elements: Object.keys(options),
  required,
})
const date = (key: string, required = false): Column => ({
  key,
  type: "datetime",
  required,
})
const integer = (key: string): Column => ({
  key,
  type: "integer",
  required: true,
})

type Index = [column: string, type: "key" | "unique"]

const schema: { id: string; columns: Column[]; indexes: Index[] }[] = [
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
      choice("type", TYPES),
      text("brand", 64),
      text("model", 128),
      text("serialNo", 128, false),
      choice("status", ASSET_STATUSES),
      choice("condition", ASSET_CONDITIONS, false),
      text("locationId", 36),
      text("assignedUserId", 36, false),
      date("purchaseDate"),
      { key: "purchasePrice", type: "float", required: false },
      text("supplier", 128, false),
      date("warrantyEnd"),
      text("remarks", 2000, false),
      text("specs", 4000, false),
      text("requestId", 36, false),
      date("archivedAt"),
    ],
    indexes: [
      ["assetTag", "unique"],
      ["type", "key"],
      ["status", "key"],
      ["condition", "key"],
      ["locationId", "key"],
      ["assignedUserId", "key"],
      ["archivedAt", "key"],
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
    // Equipment connected to a host, such as a monitor on a PC. Kept as history.
    id: TABLES.assetLinks,
    columns: [
      text("assetId", 36),
      text("hostId", 36),
      text("linkedBy", 36),
      date("linkedAt", true),
      date("unlinkedAt"),
    ],
    indexes: [
      ["assetId", "key"],
      ["hostId", "key"],
    ],
  },
  {
    id: TABLES.assetFiles,
    columns: [
      text("assetId", 36),
      text("fileId", 36),
      text("name", 255),
      choice("kind", FILE_KINDS),
      integer("size"),
      text("uploadedBy", 36),
    ],
    indexes: [["assetId", "key"]],
  },
  {
    id: TABLES.stockItems,
    columns: [
      choice("type", TYPES),
      text("brand", 64, false),
      text("model", 128, false),
      text("specs", 2000, false),
      integer("quantity"),
      text("locationId", 36),
      text("remarks", 2000, false),
    ],
    indexes: [
      ["type", "key"],
      ["locationId", "key"],
    ],
  },
  {
    id: TABLES.stockMovements,
    columns: [
      text("itemId", 36),
      integer("change"),
      integer("balance"),
      text("reason", 256),
      text("actorId", 36),
    ],
    indexes: [["itemId", "key"]],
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
    indexes: [
      ["entityId", "key"],
      ["entityType", "key"],
      ["action", "key"],
    ],
  },
  {
    // Device requests, replacements, fault reports and returns.
    id: TABLES.requests,
    columns: [
      text("userId", 36),
      choice("kind", REQUEST_KINDS),
      choice("status", REQUEST_STATUSES),
      text("type", 32, false),
      text("assetId", 36, false),
      text("issueAssetId", 36, false),
      text("reason", 1000),
      text("note", 1000, false),
      text("handledBy", 36, false),
    ],
    indexes: [
      ["userId", "key"],
      ["kind", "key"],
      ["status", "key"],
      ["assetId", "key"],
    ],
  },
  {
    id: TABLES.notifications,
    columns: [
      text("userId", 36),
      text("title", 128),
      text("body", 512),
      text("link", 128),
      date("readAt"),
    ],
    indexes: [
      ["userId", "key"],
      ["readAt", "key"],
    ],
  },
  {
    id: TABLES.brands,
    columns: [text("name", 64)],
    indexes: [["name", "unique"]],
  },
  {
    id: TABLES.suppliers,
    columns: [text("name", 128)],
    indexes: [["name", "unique"]],
  },
  { id: TABLES.settings, columns: [text("value", 4000, false)], indexes: [] },
]

/** Old values to rewrite before a choice is removed from a column. */
const renamed: Record<string, Record<string, string>> = {
  [`${TABLES.assets}.status`]: { in_store: "available" },
}

/** Appwrite changes columns in the background. */
async function waitForColumn(tableId: string, key: string) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const column = await tablesDB.getColumn({
      databaseId: DATABASE_ID,
      tableId,
      key,
    })
    if (column.status === "available") return
    if (column.status === "failed" || column.status === "stuck") break
    await sleep(1000)
  }
  throw new Error(`Column ${tableId}.${key} did not become available`)
}

function addColumn(tableId: string, column: Column) {
  const target = {
    databaseId: DATABASE_ID,
    tableId,
    key: column.key,
    required: column.required,
  }
  switch (column.type) {
    case "varchar":
      return tablesDB.createVarcharColumn({ ...target, size: column.size })
    case "enum":
      return tablesDB.createEnumColumn({
        ...target,
        elements: column.elements,
      })
    case "datetime":
      return tablesDB.createDatetimeColumn(target)
    case "float":
      return tablesDB.createFloatColumn(target)
    case "integer":
      return tablesDB.createIntegerColumn(target)
  }
}

async function setChoices(
  tableId: string,
  column: Column & { type: "enum" },
  elements: string[]
) {
  await tablesDB.updateEnumColumn({
    databaseId: DATABASE_ID,
    tableId,
    key: column.key,
    elements,
    required: column.required,
    xdefault: null,
  })
  await waitForColumn(tableId, column.key)
}

/** Brings an existing table's columns up to date. */
async function upgradeTable(tableId: string, columns: Column[]) {
  const { columns: current } = await tablesDB.listColumns({
    databaseId: DATABASE_ID,
    tableId,
    queries: [Query.limit(100)],
  })
  const byKey = new Map(
    (
      current as unknown as (Models.ColumnString & { elements?: string[] })[]
    ).map((c) => [c.key, c])
  )

  for (const column of columns) {
    const existing = byKey.get(column.key)
    if (!existing) {
      await addColumn(tableId, column)
      await waitForColumn(tableId, column.key)
      console.log(`added    column ${tableId}.${column.key}`)
    } else if (column.type === "enum") {
      const old = existing.elements ?? []
      if ([...old].sort().join() === [...column.elements].sort().join())
        continue
      // Allow old and new values, move the rows across, then drop old values.
      await setChoices(tableId, column, [
        ...new Set([...old, ...column.elements]),
      ])
      const moves = renamed[`${tableId}.${column.key}`] ?? {}
      for (const [from, to] of Object.entries(moves)) {
        if (!old.includes(from)) continue
        await tablesDB.updateRows({
          databaseId: DATABASE_ID,
          tableId,
          data: { [column.key]: to },
          queries: [Query.equal(column.key, from)],
        })
      }
      // Fails, leaving the wider list, if a row still uses a dropped value.
      await setChoices(tableId, column, column.elements)
      console.log(`updated  choices ${tableId}.${column.key}`)
    } else if (existing.required && !column.required) {
      if (column.type !== "varchar") continue
      await tablesDB.updateVarcharColumn({
        databaseId: DATABASE_ID,
        tableId,
        key: column.key,
        required: false,
        xdefault: null,
      })
      await waitForColumn(tableId, column.key)
      console.log(`updated  column ${tableId}.${column.key} is now optional`)
    }
  }
}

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
      // Self-hosted Appwrite rejects inline float columns; upgradeTable adds them.
      columns: table.columns.filter((c) => c.type !== "float"),
    })
  )
  await upgradeTable(table.id, table.columns)

  for (const [column, type] of table.indexes) {
    await waitForColumn(table.id, column)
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

// No permissions: files are uploaded and downloaded through the server.
await ensure(`bucket ${FILE_BUCKET_ID}`, () =>
  storage.createBucket({
    bucketId: FILE_BUCKET_ID,
    name: "Asset files",
    permissions: [],
    maximumFileSize: FILE_MAX_BYTES,
    allowedFileExtensions: FILE_EXTENSIONS,
  })
)

for (const { teamId, name } of Object.values(ROLE_TEAMS)) {
  await ensure(`team ${teamId}`, () => teams.create({ teamId, name }))
  if ((await teams.get({ teamId })).name !== name) {
    await teams.updateName({ teamId, name })
    console.log(`renamed  team ${teamId} to ${name}`)
  }
}

// Only for a new register, so locations an administrator removed stay removed.
const { total: locationCount } = await tablesDB.listRows({
  databaseId: DATABASE_ID,
  tableId: TABLES.locations,
  queries: [Query.limit(1)],
})
if (locationCount === 0) {
  for (const [rowId, name] of Object.entries(DEFAULT_LOCATIONS)) {
    await ensure(`location ${name}`, () =>
      tablesDB.createRow<Models.DefaultRow>({
        databaseId: DATABASE_ID,
        tableId: TABLES.locations,
        rowId,
        data: { name },
      })
    )
  }
}

// The branches in the address plan, also in an existing register.
for (const { locationId } of BRANCH_RANGES) {
  await ensure(`location ${DEFAULT_LOCATIONS[locationId]}`, () =>
    tablesDB.createRow<Models.DefaultRow>({
      databaseId: DATABASE_ID,
      tableId: TABLES.locations,
      rowId: locationId,
      data: { name: DEFAULT_LOCATIONS[locationId] },
    })
  )
}

const allRows = async (tableId: string) =>
  (
    await tablesDB.listRows<Models.DefaultRow>({
      databaseId: DATABASE_ID,
      tableId,
      queries: [Query.limit(5000)],
    })
  ).rows

// Lists the brands and suppliers that existing records already use.
for (const [column, listTable, sources] of [
  ["brand", TABLES.brands, [TABLES.assets, TABLES.stockItems]],
  ["supplier", TABLES.suppliers, [TABLES.assets]],
] as const) {
  const known = new Set(
    (await allRows(listTable)).map((row) => String(row.name).toLowerCase())
  )
  for (const source of sources) {
    for (const row of await allRows(source)) {
      const name = String(row[column] ?? "").trim()
      if (!name || known.has(name.toLowerCase())) continue
      known.add(name.toLowerCase())
      await ensure(`${column} ${name}`, () =>
        tablesDB.createRow<Models.DefaultRow>({
          databaseId: DATABASE_ID,
          tableId: listTable,
          rowId: ID.unique(),
          data: { name },
        })
      )
    }
  }
}

console.log("Appwrite setup complete.")

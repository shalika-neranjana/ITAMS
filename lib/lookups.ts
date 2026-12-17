import "server-only"

import { Query } from "node-appwrite"
import { cache } from "react"

import {
  getRow,
  listAllRows,
  type Named,
  type Setting,
} from "@/lib/appwrite/db"
import { DEFAULT_LOCATIONS, TABLES } from "@/lib/itams"

type ListTable =
  typeof TABLES.locations | typeof TABLES.brands | typeof TABLES.suppliers

const named = (table: ListTable) =>
  listAllRows<Named>(table, [Query.orderAsc("name")])

/** Location names by ID, in name order. */
export const getLocations = cache(async (): Promise<Record<string, string>> =>
  Object.fromEntries(
    (await named(TABLES.locations)).map((row) => [row.$id, row.name])
  )
)

/**
 * Location names, including branches in the address plan that the register
 * doesn't have yet, so an address always shows its branch.
 */
export const getBranchNames = cache(
  async (): Promise<Record<string, string>> => ({
    ...DEFAULT_LOCATIONS,
    ...(await getLocations()),
  })
)

export const getBrands = cache(async () =>
  (await named(TABLES.brands)).map((row) => row.name)
)

export const getSuppliers = cache(async () =>
  (await named(TABLES.suppliers)).map((row) => row.name)
)

/** Setting row IDs. */
export const SETTINGS = {
  disabledTypes: "disabled-types",
  signupDomain: "signup-domain",
} as const

export const getSetting = cache(
  async (key: (typeof SETTINGS)[keyof typeof SETTINGS]) =>
    (await getRow<Setting>(TABLES.settings, key))?.value ?? null
)

/** Types an administrator has switched off for new records. */
export async function getDisabledTypes() {
  return ((await getSetting(SETTINGS.disabledTypes)) ?? "")
    .split(",")
    .filter(Boolean)
}

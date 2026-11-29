import { TABLES } from "@/lib/itams"

/** The administrator's lists, and the record columns that use each one. */
export const LOOKUP_LISTS = {
  locations: {
    title: "Locations",
    noun: "location",
    table: TABLES.locations,
    max: 64,
    // Records point to a location by ID.
    usedBy: [
      [TABLES.assets, "locationId"],
      [TABLES.stockItems, "locationId"],
      [TABLES.profiles, "locationId"],
    ],
    byName: false,
  },
  brands: {
    title: "Brands",
    noun: "brand",
    table: TABLES.brands,
    max: 64,
    usedBy: [
      [TABLES.assets, "brand"],
      [TABLES.stockItems, "brand"],
    ],
    byName: true,
  },
  suppliers: {
    title: "Suppliers",
    noun: "supplier",
    table: TABLES.suppliers,
    max: 128,
    usedBy: [[TABLES.assets, "supplier"]],
    byName: true,
  },
} as const

export type LookupList = keyof typeof LOOKUP_LISTS

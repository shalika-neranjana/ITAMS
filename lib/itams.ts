// Shared constants for the app and the setup scripts. No secrets here.

export const DATABASE_ID = "itams"

export const TABLES = {
  locations: "locations",
  profiles: "profiles",
  profilePrivate: "profile_private",
  assets: "assets",
  assetAssignments: "asset_assignments",
  ipAddresses: "ip_addresses",
  auditLogs: "audit_logs",
} as const

/** The eight divisions from the SRS. The key is used as the row ID. */
export const LOCATIONS = {
  "dg-office": "DG Office",
  it: "IT",
  planning: "Planning",
  trademark: "Trademark",
  legal: "Legal",
  patent: "Patent",
  accounting: "Accounting",
  hr: "HR",
} as const

/** Roles backed by an Appwrite team with the same ID. Others are "normal". */
export const ROLE_TEAMS = {
  admin: "Admin",
  it: "IT Division User",
  store: "Store User",
} as const

export type Role = keyof typeof ROLE_TEAMS | "normal"

export const ROLE_LABELS: Record<Role, string> = {
  ...ROLE_TEAMS,
  normal: "Normal User",
}

export const ASSET_TYPES = {
  desktop: "Desktop PC",
  monitor: "Monitor",
  laptop: "Laptop",
  keyboard: "Keyboard",
  mouse: "Mouse",
  printer: "Printer",
  ups: "UPS",
  other: "Other",
} as const

export type AssetType = keyof typeof ASSET_TYPES

export const ASSET_STATUSES = {
  in_store: "In Store",
  assigned: "Assigned",
  under_repair: "Under Repair",
  disposed: "Disposed",
} as const

export type AssetStatus = keyof typeof ASSET_STATUSES

export const IP_STATUSES = {
  free: "Free",
  assigned: "Assigned",
  reserved: "Reserved",
} as const

export type IpStatus = keyof typeof IP_STATUSES

export type Permission = "inventory:view" | "inventory:edit" | "ip:manage"

const PERMISSIONS: Record<Permission, readonly Role[]> = {
  "inventory:view": ["store", "it", "admin"],
  "inventory:edit": ["store", "admin"],
  "ip:manage": ["it", "admin"],
}

export function can(role: Role, permission: Permission) {
  return PERMISSIONS[permission].includes(role)
}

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
  assetLinks: "asset_links",
  assetFiles: "asset_files",
  stockItems: "stock_items",
  stockMovements: "stock_movements",
  requests: "requests",
  notifications: "notifications",
  brands: "brands",
  suppliers: "suppliers",
  settings: "settings",
} as const

/**
 * The divisions from the SRS and the branches in the address plan. They are
 * added when the register is first set up; the branches are also added to an
 * existing register.
 */
export const DEFAULT_LOCATIONS = {
  "dg-office": "DG Office",
  it: "IT",
  planning: "Planning",
  trademark: "Trademark",
  legal: "Legal",
  patent: "Patent",
  accounting: "Accounting",
  hr: "HR",
  "server-room": "Server Room",
  admin: "Admin",
} as const

/** The office networks. Each one uses the same branch ranges below. */
export const BRANCH_NETWORKS = ["192.168.1", "192.168.128"] as const

/**
 * The static address plan: the last part of an address on either office
 * network says which branch it belongs to. Each range names a location.
 */
export const BRANCH_RANGES = [
  { first: 1, last: 20, locationId: "server-room" },
  { first: 21, last: 30, locationId: "dg-office" },
  { first: 31, last: 50, locationId: "admin" },
  { first: 51, last: 80, locationId: "accounting" },
  { first: 81, last: 160, locationId: "trademark" },
  { first: 161, last: 200, locationId: "it" },
  { first: 201, last: 255, locationId: "patent" },
] as const satisfies readonly {
  first: number
  last: number
  locationId: keyof typeof DEFAULT_LOCATIONS
}[]

/** The location an office address is planned for, if it is in the plan. */
export function branchOf(ip: string): string | undefined {
  const dot = ip.lastIndexOf(".")
  if (!(BRANCH_NETWORKS as readonly string[]).includes(ip.slice(0, dot))) {
    return undefined
  }
  const host = Number(ip.slice(dot + 1))
  return BRANCH_RANGES.find((r) => host >= r.first && host <= r.last)
    ?.locationId
}

/** Sorts IPv4 addresses by number, so .2 comes before .10. */
export function compareIp(a: string, b: string) {
  const pa = a.split(".").map(Number)
  const pb = b.split(".").map(Number)
  for (let i = 0; i < 4; i++) {
    if (pa[i] !== pb[i]) return (pa[i] ?? 0) - (pb[i] ?? 0)
  }
  return 0
}

/**
 * Roles granted on top of USER, which every registered person has. Each one is
 * an Appwrite team, and a person can be in several.
 */
export const ROLE_TEAMS = {
  ADMIN: { teamId: "admin", name: "Administrator" },
  MANAGER: { teamId: "it", name: "Manager" },
  STORE_MANAGER: { teamId: "store", name: "Store Manager" },
} as const

export type GrantedRole = keyof typeof ROLE_TEAMS
export type Role = "USER" | GrantedRole

export const ROLE_LABELS: Record<Role, string> = {
  USER: "User",
  ADMIN: ROLE_TEAMS.ADMIN.name,
  MANAGER: ROLE_TEAMS.MANAGER.name,
  STORE_MANAGER: ROLE_TEAMS.STORE_MANAGER.name,
}

export const roleNames = (roles: readonly Role[]) =>
  roles
    .filter((role) => role !== "USER" || roles.length === 1)
    .map((role) => ROLE_LABELS[role])
    .join(", ")

/** Storage bucket for asset photos, invoices and warranty documents. */
export const FILE_BUCKET_ID = "asset_files"
// Vercel limits a request to 4.5 MB, which includes the form around the file.
export const FILE_MAX_BYTES = 4 * 1024 * 1024
export const FILE_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "pdf",
  "docx",
  "xlsx",
]

export const FILE_KINDS = {
  photo: "Photo",
  invoice: "Invoice",
  warranty: "Warranty document",
  other: "Other",
} as const

export type FileKind = keyof typeof FILE_KINDS

export const ASSET_STATUSES = {
  available: "Available",
  assigned: "Assigned",
  reserved: "Reserved",
  under_repair: "Under repair",
  retired: "Retired",
  disposed: "Disposed",
  missing: "Missing",
} as const

export type AssetStatus = keyof typeof ASSET_STATUSES

export const ASSET_CONDITIONS = {
  new: "Brand new",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  faulty: "Faulty",
  beyond_repair: "Beyond repair",
} as const

export type AssetCondition = keyof typeof ASSET_CONDITIONS

/**
 * Statuses an edit may set. While someone holds the asset, it must be returned
 * before it can leave their care. Only assigning sets "assigned" otherwise.
 */
export function editableStatuses(held: boolean): AssetStatus[] {
  return held
    ? ["assigned", "under_repair", "missing"]
    : [
        "available",
        "reserved",
        "under_repair",
        "retired",
        "disposed",
        "missing",
      ]
}

/** Out of service: no IP address, connections or new holder. */
export function isOutOfService(status: AssetStatus) {
  return status === "retired" || status === "disposed"
}

/** Free to hand to someone now: not held, reserved for a request or archived. */
export function canBeAssigned(asset: {
  status: AssetStatus
  assignedUserId: string | null
  requestId: string | null
  archivedAt: string | null
}) {
  return (
    !asset.assignedUserId &&
    !asset.requestId &&
    !asset.archivedAt &&
    (asset.status === "available" || asset.status === "reserved")
  )
}

export const IP_STATUSES = {
  free: "Free",
  assigned: "Assigned",
  reserved: "Reserved",
} as const

export type IpStatus = keyof typeof IP_STATUSES

export const REQUEST_KINDS = {
  new: "New device",
  replacement: "Replacement",
  fault: "Fault report",
  return: "Return",
} as const

export type RequestKind = keyof typeof REQUEST_KINDS

export const REQUEST_STATUSES = {
  pending: "Pending",
  configuring: "With IT for setup",
  ready: "Ready to collect",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
} as const

export type RequestStatus = keyof typeof REQUEST_STATUSES

/** Requests that still need someone to act. */
export const OPEN_STATUSES: RequestStatus[] = [
  "pending",
  "configuring",
  "ready",
]

export type Permission =
  | "assets:view"
  | "assets:edit"
  | "assets:issue"
  | "stock:manage"
  | "requests:handle"
  | "ip:manage"
  | "tasks:handle"
  | "system:manage"

const PERMISSIONS: Record<Permission, readonly Role[]> = {
  "assets:view": ["MANAGER", "STORE_MANAGER", "ADMIN"],
  // Add, edit, archive, attach files and connect equipment.
  "assets:edit": ["MANAGER", "ADMIN"],
  // Hand devices to users and take them back.
  "assets:issue": ["STORE_MANAGER", "ADMIN"],
  "stock:manage": ["STORE_MANAGER", "ADMIN"],
  "requests:handle": ["STORE_MANAGER", "ADMIN"],
  "ip:manage": ["MANAGER", "ADMIN"],
  "tasks:handle": ["MANAGER", "ADMIN"],
  // Users, roles, lookup lists, settings and audit logs.
  "system:manage": ["ADMIN"],
}

export function can(roles: readonly Role[], permission: Permission) {
  return PERMISSIONS[permission].some((role) => roles.includes(role))
}

/** Raster images that may be shown in the page, by extension. */
const PREVIEWS: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
}

/** The image type to preview a file as, if it is one. */
export function previewType(name: string): string | undefined {
  return PREVIEWS[name.split(".").pop()?.toLowerCase() ?? ""]
}

import "server-only"

import { Query } from "node-appwrite"

import {
  listAllRows,
  listRows,
  type Asset,
  type DeviceRequest,
  type Profile,
} from "@/lib/appwrite/db"
import { TYPES } from "@/lib/catalog"
import { OPEN_STATUSES, REQUEST_KINDS, TABLES } from "@/lib/itams"

export const CHANGED =
  "This record was changed by someone else. Reload and try again."

/** Every registered person, and their names by ID. */
export async function getPeople() {
  const profiles = await listAllRows<Profile>(TABLES.profiles, [
    Query.orderAsc("name"),
  ])
  const names = new Map(profiles.map((p): [string, string] => [p.$id, p.name]))
  return { profiles, names }
}

/** Open requests about a device. */
export async function openRequestsFor(assetId: string) {
  const { rows } = await listRows<DeviceRequest>(TABLES.requests, [
    Query.equal("assetId", assetId),
    Query.equal("status", OPEN_STATUSES),
    Query.limit(100),
  ])
  return rows
}

/** The assets with these IDs, keyed by ID. */
export async function assetsById(ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  const found = new Map<string, Asset>()
  for (let start = 0; start < wanted.length; start += 100) {
    const chunk = wanted.slice(start, start + 100)
    const { rows } = await listRows<Asset>(TABLES.assets, [
      Query.equal("$id", chunk),
      Query.limit(chunk.length),
    ])
    for (const row of rows) found.set(row.$id, row)
  }
  return found
}

export const deviceName = (asset: Asset) =>
  `${asset.assetTag}: ${TYPES[asset.type].label}, ${asset.brand} ${asset.model}`

/** A short description such as "Replacement: Monitor". */
export function requestTitle(request: DeviceRequest, device?: Asset) {
  const about = request.type
    ? TYPES[request.type].label
    : (device?.assetTag ?? "device")
  return `${REQUEST_KINDS[request.kind]}: ${about}`
}

// Appwrite Function: receives the JSON from Send-PcInventory.ps1 and arranges it
// into the ITAMS `assets` table (create, or update the hardware fields).
// Env: INGEST_TOKEN (required);
//      APPWRITE_FUNCTION_API_ENDPOINT / APPWRITE_FUNCTION_PROJECT_ID are provided.
import { createHash, timingSafeEqual } from "node:crypto"
import { Client, Query, TablesDB } from "node-appwrite"

const DATABASE_ID = "itams"
const JUNK_SERIALS = /^(to be filled.*|default string|system serial number|none|n\/a|0+|123456789.*|unknown|)$/i

const clip = (value, max) => String(value ?? "").trim().slice(0, max)
const same = (a, b) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

function pickType(p) {
  if (/server/i.test(p.os ?? "")) return "server"
  const laptop = [8, 9, 10, 11, 12, 14, 18, 21, 30, 31, 32]
  return p.hasBattery || (p.chassisTypes ?? []).some((c) => laptop.includes(c))
    ? "laptop"
    : "desktop"
}

function storageText(disks = []) {
  const parts = disks
    .filter((d) => d.sizeGb > 0)
    .map((d) => {
      const kind = /ssd|nvme|solid/i.test(`${d.model} ${d.media}`) ? "SSD" : "HDD"
      return d.sizeGb >= 1000
        ? `${+(d.sizeGb / 1000).toFixed(1)} TB ${kind}`
        : `${d.sizeGb} GB ${kind}`
    })
  return clip(parts.join(" + "), 200)
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/
const isMask = (m) =>
  IPV4.test(m) &&
  /^1+0*$/.test(m.split(".").map((x) => Number(x).toString(2).padStart(8, "0")).join(""))

/** The PC's usable IPv4 addresses (no loopback / link-local), with mask and gateway. */
function currentAddresses(p) {
  const out = new Map()
  for (const nic of p.network ?? []) {
    const gateway = (nic.gateway ?? []).find((g) => IPV4.test(g)) ?? "0.0.0.0"
    for (const a of nic.addresses ?? []) {
      if (!IPV4.test(a.ip) || /^(127\.|169\.254\.|0\.)/.test(a.ip)) continue
      out.set(a.ip, { ip: a.ip, subnet: isMask(a.mask) ? a.mask : "255.255.255.0", gateway })
    }
  }
  return [...out.values()]
}

export default async ({ req, res, log, error }) => {
  if (req.method !== "POST") return res.json({ error: "POST only" }, 405)

  const secret = process.env.INGEST_TOKEN
  const given = String(req.headers["x-ingest-token"] ?? "")
  if (!secret || !same(given, secret)) return res.json({ error: "Unauthorized" }, 401)

  const p = req.bodyJson
  if (!p || typeof p !== "object" || p.schema !== 1 || !p.hostname) {
    return res.json({ error: "Invalid payload" }, 400)
  }

  const db = new TablesDB(
    new Client()
      .setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
      .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
      .setKey(req.headers["x-appwrite-key"])
  )

  // Identity: BIOS serial when it is real, otherwise the hardware UUID / machine GUID.
  const serial = clip(p.serialNumber, 128)
  const identity = JUNK_SERIALS.test(serial)
    ? `uuid:${clip(p.uuid || p.machineGuid, 100)}`
    : serial
  const assetId = createHash("sha1").update(identity.toLowerCase()).digest("hex").slice(0, 32)

  const mac = clip(p.network?.[0]?.mac, 17).toUpperCase().replaceAll("-", ":")
  const specs = {
    hostname: clip(p.hostname, 200),
    processor: clip(p.processor, 200),
    ram: `${p.ramGb} GB`,
    storage: storageText(p.disks),
    os: clip(`${p.os} (build ${p.osBuild})`, 200),
    ...(/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac) ? { macAddress: mac } : {}),
  }
  for (const k of Object.keys(specs)) if (!specs[k]) delete specs[k]

  const brand = clip(p.manufacturer, 64) || "Unknown"
  const model = clip(p.model, 128) || "Unknown"
  const type = pickType(p)
  const hardware = { type, brand, model, serialNo: identity, specs: JSON.stringify(specs) }

  const audit = (id, action, details, entityType = "asset") =>
    db.createRow({
      databaseId: DATABASE_ID,
      tableId: "audit_logs",
      rowId: "unique()",
      data: { actorId: "pc-agent", action, entityType, entityId: id, details: clip(details, 1024) },
    })

  const ips = (p.network ?? []).flatMap((n) => n.ipv4 ?? []).join(",")
  const details = `host=${specs.hostname} ip=${ips} user=${clip(p.currentUser, 100)}`

  const T = (tableId) => ({ databaseId: DATABASE_ID, tableId })

  /** Records the PC's current IPs on the asset and releases ones it no longer has. */
  async function syncIps(id) {
    const current = currentAddresses(p)
    const held = await db.listRows({ ...T("ip_addresses"), queries: [Query.equal("assetId", id), Query.limit(100)] })
    const keep = new Set(current.map((c) => c.ip))
    for (const row of held.rows) {
      if (keep.has(row.ip)) continue
      await db.updateRow({ ...T("ip_addresses"), rowId: row.$id, data: { status: "free", assetId: null } })
      await audit(row.$id, "ip.scan.release", `${row.ip} no longer on ${specs.hostname}`, "ip")
    }
    for (const c of current) {
      const found = await db.listRows({ ...T("ip_addresses"), queries: [Query.equal("ip", c.ip), Query.limit(1)] })
      const row = found.rows[0]
      if (!row) {
        const made = await db.createRow({ ...T("ip_addresses"), rowId: "unique()", data: { ...c, status: "assigned", assetId: id } })
        await audit(made.$id, "ip.scan.create", `${c.ip} on ${specs.hostname}`, "ip")
      } else if (row.assetId !== id || row.status !== "assigned" || row.subnet !== c.subnet || row.gateway !== c.gateway) {
        await db.updateRow({ ...T("ip_addresses"), rowId: row.$id, data: { ...c, status: "assigned", assetId: id } })
        const from = row.assetId && row.assetId !== id ? ` (was on asset ${row.assetId})` : ""
        await audit(row.$id, "ip.scan.assign", `${c.ip} on ${specs.hostname}${from}`, "ip")
      }
    }
    return current.map((c) => c.ip)
  }

  // 1. Already registered under this id -> refresh hardware fields only.
  let existingId = null
  try {
    await db.getRow({ databaseId: DATABASE_ID, tableId: "assets", rowId: assetId })
    existingId = assetId
  } catch (e) {
    if (e.code !== 404) throw e
  }

  // 2. Registered by hand with the same tag -> adopt it (never overwrite status/owner).
  const baseTag = clip(`PC-${p.hostname}`.toUpperCase(), 64)
  if (!existingId) {
    const found = await db.listRows({
      databaseId: DATABASE_ID,
      tableId: "assets",
      queries: [Query.equal("assetTag", baseTag), Query.limit(1)],
    })
    if (found.rows[0]) existingId = found.rows[0].$id
  }

  if (existingId) {
    await db.updateRow({ databaseId: DATABASE_ID, tableId: "assets", rowId: existingId, data: hardware })
    await audit(existingId, "asset.scan", details)
    const current = await db.getRow({ ...T("assets"), rowId: existingId })
    const active = !current.archivedAt && !["retired", "disposed"].includes(current.status)
    const ipAddresses = active ? await syncIps(existingId) : []
    return res.json({ ok: true, action: "updated", assetId: existingId, assetTag: current.assetTag, ipAddresses })
  }

  // 3. New PC. Keep brand list tidy and pick a valid location.
  const brands = await db.listRows({
    databaseId: DATABASE_ID,
    tableId: "brands",
    queries: [Query.equal("name", brand), Query.limit(1)],
  })
  if (!brands.rows.length) {
    await db
      .createRow({ databaseId: DATABASE_ID, tableId: "brands", rowId: "unique()", data: { name: brand } })
      .catch(() => {}) // already added by a parallel scan
  }

  // The location is never guessed. It is only set when the script was told one
  // explicitly (-LocationId); otherwise the asset goes to "Unassigned" until
  // someone sets the real location in the app. (assets.locationId is required.)
  let locationId = ""
  if (p.locationId) {
    try {
      await db.getRow({ databaseId: DATABASE_ID, tableId: "locations", rowId: clip(p.locationId, 36) })
      locationId = clip(p.locationId, 36)
    } catch {}
  }
  if (!locationId) {
    locationId = "unassigned"
    await db
      .createRow({ databaseId: DATABASE_ID, tableId: "locations", rowId: locationId, data: { name: "Unassigned" } })
      .catch(() => {}) // already exists
  }

  await db.createRow({
    databaseId: DATABASE_ID,
    tableId: "assets",
    rowId: assetId,
    data: {
      ...hardware,
      assetTag: baseTag,
      status: "available",
      condition: "good",
      locationId,
      remarks: "Auto-registered by PC inventory script. Set the location and review the tag and condition.",
    },
  })
  await audit(assetId, "asset.scan.create", details)
  const ipAddresses = await syncIps(assetId)
  log(`created ${baseTag}`)
  return res.json({ ok: true, action: "created", assetId, assetTag: baseTag, ipAddresses }, 201)
}

"use server"

import { revalidatePath } from "next/cache"

import { audit, createRow, getRow, updateRow } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { typeKeys, TYPES } from "@/lib/catalog"
import type { ActionState } from "@/lib/forms"
import { TABLES } from "@/lib/itams"
import { SETTINGS } from "@/lib/lookups"

async function saveSetting(actorId: string, key: string, value: string) {
  if (await getRow(TABLES.settings, key)) {
    await updateRow(TABLES.settings, key, { value })
  } else {
    await createRow(TABLES.settings, { value }, { rowId: key })
  }
  await audit({
    actorId,
    action: "setting.update",
    entityType: "setting",
    entityId: key,
    details: value.slice(0, 1024),
  })
  revalidatePath("/", "layout")
}

export async function saveSignupDomain(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("system:manage")
  const domain = String(formData.get("domain") ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
  if (domain && !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain)) {
    return { error: "Enter a domain, such as nipo.gov.lk." }
  }
  await saveSetting(user.id, SETTINGS.signupDomain, domain)
  return { message: "Saved." }
}

/** Unticked types can't be chosen for new records. Existing ones are kept. */
export async function saveCategories(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePermission("system:manage")
  const disabled = Object.keys(TYPES).filter((key) => !formData.has(key))
  if (typeKeys("individual").every((key) => disabled.includes(key))) {
    return { error: "Keep at least one device type switched on." }
  }
  await saveSetting(user.id, SETTINGS.disabledTypes, disabled.join(","))
  return { message: "Saved." }
}

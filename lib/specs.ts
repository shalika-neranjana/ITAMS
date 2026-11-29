import { TYPES, type TypeKey } from "@/lib/catalog"

const MAC = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/

/**
 * Reads the type's own fields (named "spec_*") from a form. Fields belonging to
 * other types are ignored.
 */
export function parseSpecs(
  type: TypeKey,
  formData: FormData
): { specs: string; error?: never } | { specs?: never; error: string } {
  const specs: Record<string, string> = {}

  for (const [key, field] of Object.entries(TYPES[type].fields ?? {})) {
    let value = String(formData.get(`spec_${key}`) ?? "").trim()
    if (!value) continue
    if (value.length > 200) return { error: `${field.label} is too long.` }

    if (field.options && !field.options.includes(value)) {
      return { error: `Choose a valid ${field.label.toLowerCase()}.` }
    }
    if (field.input === "number" && !/^[1-9]\d{0,6}$/.test(value)) {
      return { error: `${field.label} must be a whole number above 0.` }
    }
    if (field.input === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return { error: `Enter a valid date for ${field.label.toLowerCase()}.` }
    }
    if (field.input === "mac") {
      value = value.toUpperCase().replaceAll("-", ":")
      if (!MAC.test(value)) {
        return { error: "Enter a MAC address such as 00:1A:2B:3C:4D:5E." }
      }
    }
    specs[key] = value
  }

  return { specs: JSON.stringify(specs) }
}

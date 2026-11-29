import { z } from "zod"

export type ActionState = { error?: string; message?: string }

/** Validates form fields. Returns the first problem as a message. */
export function parseForm<T extends z.ZodType>(
  schema: T,
  formData: FormData
): { data: z.infer<T>; error?: never } | { data?: never; error: string } {
  const result = schema.safeParse(Object.fromEntries(formData))
  if (result.success) return { data: result.data }
  return { error: result.error.issues[0].message }
}

export const field = (label: string, max: number) =>
  z
    .string({ error: `Enter ${label}.` })
    .trim()
    .min(1, `Enter ${label}.`)
    .max(max, `${label} is too long.`)

export const rowId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/)

export const isRowId = (value: string) => rowId.safeParse(value).success

const keys = (object: object) => Object.keys(object) as [string, ...string[]]

/** One of the object's keys. */
export const oneOf = (object: object, message: string) =>
  z.enum(keys(object), message)

export const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long.`)
    .transform((value) => value || null)

export const optionalDate = z
  .union([z.literal(""), z.iso.date("Enter a valid date.")])
  .transform((value) => (value ? `${value}T00:00:00.000+00:00` : null))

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

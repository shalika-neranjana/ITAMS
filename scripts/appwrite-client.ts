import { AppwriteException, Client } from "node-appwrite"

function required(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing ${name} in .env`)
  return value
}

export const client = new Client()
  .setEndpoint(required("NEXT_PUBLIC_APPWRITE_ENDPOINT"))
  .setProject(required("NEXT_PUBLIC_APPWRITE_PROJECT_ID"))
  .setKey(required("APPWRITE_API_KEY"))

/** Runs a create call and treats "already exists" as success. */
export async function ensure(label: string, create: () => Promise<unknown>) {
  try {
    await create()
    console.log(`created  ${label}`)
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 409) {
      console.log(`exists   ${label}`)
      return
    }
    throw error
  }
}

import "server-only"

import {
  Account,
  AppwriteException,
  Client,
  Storage,
  TablesDB,
  Teams,
  Users,
} from "node-appwrite"

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing ${name} in .env`)
  return value
}

function baseClient() {
  return new Client()
    .setEndpoint(
      required(
        "NEXT_PUBLIC_APPWRITE_ENDPOINT",
        process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT
      )
    )
    .setProject(
      required(
        "NEXT_PUBLIC_APPWRITE_PROJECT_ID",
        process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID
      )
    )
}

/**
 * Full access through the API key. Callers must check the user's role first.
 * A new client per call, so no session can leak between requests.
 */
export function createAdminClient() {
  const client = baseClient().setKey(
    required("APPWRITE_API_KEY", process.env.APPWRITE_API_KEY)
  )
  return {
    account: new Account(client),
    storage: new Storage(client),
    tablesDB: new TablesDB(client),
    teams: new Teams(client),
    users: new Users(client),
  }
}

/** Acts as the signed-in user. */
export function createSessionClient(secret: string) {
  return { account: new Account(baseClient().setSession(secret)) }
}

export function isAppwriteError(error: unknown, ...codes: number[]) {
  return (
    error instanceof AppwriteException &&
    (codes.length === 0 || codes.includes(error.code))
  )
}

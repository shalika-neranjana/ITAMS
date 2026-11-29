import "server-only"

import { cookies } from "next/headers"

const SESSION_COOKIE = "itams_session"
const SIGNUP_COOKIE = "itams_signup"

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const

/** A working day. The user signs in again afterwards. */
const SESSION_SECONDS = 12 * 60 * 60

export async function getSessionSecret() {
  return (await cookies()).get(SESSION_COOKIE)?.value
}

export async function setSessionSecret(secret: string) {
  ;(await cookies()).set(SESSION_COOKIE, secret, {
    ...cookieOptions,
    maxAge: SESSION_SECONDS,
  })
}

export async function clearSession() {
  ;(await cookies()).delete(SESSION_COOKIE)
}

/** Remembers which account is waiting for its email code. */
export type PendingSignup = { userId: string; email: string }

export async function getPendingSignup(): Promise<PendingSignup | null> {
  const value = (await cookies()).get(SIGNUP_COOKIE)?.value
  if (!value) return null
  try {
    const { userId, email } = JSON.parse(value)
    return typeof userId === "string" && typeof email === "string"
      ? { userId, email }
      : null
  } catch {
    return null
  }
}

export async function setPendingSignup(pending: PendingSignup) {
  ;(await cookies()).set(SIGNUP_COOKIE, JSON.stringify(pending), {
    ...cookieOptions,
    maxAge: 15 * 60, // the lifetime of Appwrite's email code
  })
}

export async function clearPendingSignup() {
  ;(await cookies()).delete(SIGNUP_COOKIE)
}

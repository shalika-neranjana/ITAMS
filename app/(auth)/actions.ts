"use server"

import { redirect } from "next/navigation"
import { ID, Query } from "node-appwrite"
import { z } from "zod"

import {
  audit,
  createRow,
  getRow,
  listRows,
  transaction,
} from "@/lib/appwrite/db"
import { createAdminClient, isAppwriteError } from "@/lib/appwrite/server"
import { allowAttempt } from "@/lib/auth/rate-limit"
import {
  clearPendingSignup,
  clearSession,
  getPendingSignup,
  setPendingSignup,
  setSessionSecret,
} from "@/lib/auth/session"
import { getAccount } from "@/lib/auth/user"
import { field, parseForm, type ActionState } from "@/lib/forms"
import { TABLES } from "@/lib/itams"
import { getLocations, getSetting, SETTINGS } from "@/lib/lookups"

const TOO_MANY = "Too many attempts. Wait 15 minutes and try again."

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."))

/**
 * Limits sign-up to one email domain, set on the Settings page or, if that is
 * empty, by SIGNUP_EMAIL_DOMAIN in .env.
 */
async function domainError(address: string) {
  const domain =
    (await getSetting(SETTINGS.signupDomain)) ||
    process.env.SIGNUP_EMAIL_DOMAIN?.trim().toLowerCase()
  if (domain && !address.endsWith(`@${domain}`)) {
    return `Use your @${domain} email address.`
  }
}

export async function login(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { data, error } = parseForm(
    z.object({ email, password: field("your password", 256) }),
    formData
  )
  if (error !== undefined) return { error }
  if (!allowAttempt(`login:${data.email}`, 10)) return { error: TOO_MANY }

  const { account, users } = createAdminClient()
  let session
  try {
    session = await account.createEmailPasswordSession(data)
  } catch (cause) {
    // The same message for every failure, so emails can't be probed.
    if (isAppwriteError(cause, 400, 401)) {
      return { error: "Email or password is incorrect." }
    }
    throw cause
  }

  if (!(await getRow(TABLES.profiles, session.userId))) {
    await users.deleteSession({
      userId: session.userId,
      sessionId: session.$id,
    })
    return {
      error: "Your registration isn't finished. Sign up with this email.",
    }
  }

  await setSessionSecret(session.secret)
  redirect("/dashboard")
}

/** Sign-up step 1: email a one-time code. */
export async function sendCode(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { data, error } = parseForm(z.object({ email }), formData)
  if (error !== undefined) return { error }
  const invalidDomain = await domainError(data.email)
  if (invalidDomain) return { error: invalidDomain }
  if (!allowAttempt(`send:${data.email}`, 5)) return { error: TOO_MANY }

  try {
    // For a known email Appwrite ignores the new ID and returns the existing one.
    const token = await createAdminClient().account.createEmailToken({
      userId: ID.unique(),
      email: data.email,
    })
    await setPendingSignup({ userId: token.userId, email: data.email })
  } catch (cause) {
    if (isAppwriteError(cause)) {
      console.error("createEmailToken failed", cause)
      return { error: "We couldn't send the code. Try again shortly." }
    }
    throw cause
  }
  redirect("/signup")
}

/** Sign-up step 2: check the code, which proves the user owns the email. */
export async function verifyCode(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const pending = await getPendingSignup()
  if (!pending) redirect("/signup")

  const { data, error } = parseForm(
    z.object({
      code: z
        .string()
        .trim()
        .regex(/^\d{6}$/, "Enter the 6-digit code."),
    }),
    formData
  )
  if (error !== undefined) return { error }
  if (!allowAttempt(`code:${pending.userId}`, 5)) return { error: TOO_MANY }

  const { account, users } = createAdminClient()
  let session
  try {
    session = await account.createSession({
      userId: pending.userId,
      secret: data.code,
    })
  } catch (cause) {
    if (isAppwriteError(cause, 400, 401)) {
      return { error: "That code is wrong or has expired." }
    }
    throw cause
  }

  await clearPendingSignup()

  if (await getRow(TABLES.profiles, session.userId)) {
    await users.deleteSession({
      userId: session.userId,
      sessionId: session.$id,
    })
    redirect("/login?registered=1")
  }

  await users.updateEmailVerification({
    userId: session.userId,
    emailVerification: true,
  })
  await setSessionSecret(session.secret)
  redirect("/signup")
}

export async function restartSignup() {
  await clearPendingSignup()
  await clearSession()
  redirect("/signup")
}

const profileSchema = z
  .object({
    name: field("your full name", 128),
    nic: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^(\d{9}[VX]|\d{12})$/,
        "Enter 12 digits, or 9 digits followed by V or X."
      ),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(256, "Password is too long."),
    confirmPassword: z.string(),
    locationId: field("your location", 36),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match.",
  })

/** Sign-up step 3: save the profile and set the password. */
export async function completeProfile(
  _state: ActionState,
  formData: FormData
): Promise<ActionState> {
  const current = await getAccount()
  // An unverified account must never get a profile.
  if (!current?.emailVerification || !current.email) {
    await clearSession()
    redirect("/signup")
  }
  const userId = current.$id
  const address = current.email.toLowerCase()
  const invalidDomain = await domainError(address)
  if (invalidDomain) return { error: invalidDomain }
  if (await getRow(TABLES.profiles, userId)) redirect("/dashboard")

  const { data, error } = parseForm(profileSchema, formData)
  if (error !== undefined) return { error }
  if (!Object.hasOwn(await getLocations(), data.locationId)) {
    return { error: "Choose your location." }
  }

  const duplicateNic = "That NIC number is already registered."
  const { total } = await listRows(TABLES.profilePrivate, [
    Query.equal("nic", data.nic),
  ])
  if (total > 0) return { error: duplicateNic }

  const { account, users } = createAdminClient()
  try {
    await users.updatePassword({ userId, password: data.password })
  } catch (cause) {
    if (isAppwriteError(cause, 400)) {
      return { error: "Choose a stronger password." }
    }
    throw cause
  }
  await users.updateName({ userId, name: data.name })

  try {
    await transaction(async (tx) => {
      const options = { rowId: userId, transactionId: tx }
      await createRow(TABLES.profilePrivate, { nic: data.nic }, options)
      await createRow(
        TABLES.profiles,
        { name: data.name, email: address, locationId: data.locationId },
        options
      )
      await audit(
        {
          actorId: userId,
          action: "user.register",
          entityType: "user",
          entityId: userId,
        },
        tx
      )
    })
  } catch (cause) {
    if (isAppwriteError(cause, 409)) return { error: duplicateNic }
    throw cause
  }

  // End any session created before the email was verified, then start fresh.
  await users.deleteSessions({ userId })
  const session = await account.createEmailPasswordSession({
    email: address,
    password: data.password,
  })
  await setSessionSecret(session.secret)
  redirect("/dashboard")
}

export async function logout() {
  const current = await getAccount()
  if (current) {
    const { users } = createAdminClient()
    await users.deleteSessions({ userId: current.$id })
  }
  await clearSession()
  redirect("/login")
}

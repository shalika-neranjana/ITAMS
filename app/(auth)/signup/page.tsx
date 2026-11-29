import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import {
  completeProfile,
  restartSignup,
  sendCode,
  verifyCode,
} from "@/app/(auth)/actions"
import { ActionForm } from "@/components/action-form"
import { SelectField, TextField } from "@/components/form-field"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getPendingSignup } from "@/lib/auth/session"
import { getAccount, getCurrentUser } from "@/lib/auth/user"
import { getLocations } from "@/lib/lookups"

export const metadata: Metadata = { title: "Sign up" }

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/dashboard")

  // The step follows from the cookies, so a refresh keeps the user's place.
  const account = await getAccount()
  const verified = account?.emailVerification ? account : null
  const pending = verified ? null : await getPendingSignup()
  const step = verified ? 3 : pending ? 2 : 1
  const locations = verified ? await getLocations() : {}

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Create your account</h1>
        </CardTitle>
        <CardDescription>
          Step {step} of 3:{" "}
          {verified
            ? `complete your profile for ${verified.email}.`
            : pending
              ? `enter the code sent to ${pending.email}.`
              : "verify your email address."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {verified ? (
          <ActionForm
            key="profile"
            action={completeProfile}
            submitLabel="Create account"
          >
            <TextField
              label="Full name"
              name="name"
              autoComplete="name"
              required
            />
            <TextField label="NIC number" name="nic" maxLength={12} required />
            <TextField
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <TextField
              label="Confirm password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <SelectField
              label="Location"
              name="locationId"
              options={locations}
              placeholder="Choose a division"
              required
            />
          </ActionForm>
        ) : pending ? (
          <>
            <ActionForm
              key="code"
              action={verifyCode}
              submitLabel="Verify code"
            >
              <TextField
                label="6-digit code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
              />
            </ActionForm>
            <ActionForm
              action={sendCode}
              submitLabel="Send a new code"
              variant="outline"
            >
              <input type="hidden" name="email" value={pending.email} />
            </ActionForm>
          </>
        ) : (
          <ActionForm key="email" action={sendCode} submitLabel="Send code">
            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </ActionForm>
        )}

        {step > 1 && (
          <form action={restartSignup}>
            <Button type="submit" variant="link" className="px-0">
              Use a different email
            </Button>
          </form>
        )}
        <p className="text-xs text-muted-foreground">
          Already registered?{" "}
          <Link href="/login" className="text-link underline">
            Log in
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

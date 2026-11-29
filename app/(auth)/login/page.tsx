import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { login } from "@/app/(auth)/actions"
import { ActionForm } from "@/components/action-form"
import { TextField } from "@/components/form-field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getCurrentUser } from "@/lib/auth/user"

export const metadata: Metadata = { title: "Log in" }

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/dashboard")
  const { registered } = await searchParams

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Log in</h1>
        </CardTitle>
        <CardDescription>Use your email and password.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {registered && (
          <Alert>
            <AlertDescription>
              You already have an account. Log in below.
            </AlertDescription>
          </Alert>
        )}
        <ActionForm action={login} submitLabel="Log in">
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </ActionForm>
        <p className="text-xs text-muted-foreground">
          New here?{" "}
          <Link href="/signup" className="text-link underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

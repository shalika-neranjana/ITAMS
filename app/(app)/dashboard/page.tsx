import type { Metadata } from "next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { requireUser } from "@/lib/auth/user"
import { LOCATIONS, ROLE_LABELS } from "@/lib/itams"

export const metadata: Metadata = { title: "Overview" }

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const user = await requireUser()
  const { denied } = await searchParams

  return (
    <>
      {denied && (
        <Alert variant="destructive">
          <AlertDescription>
            Your role doesn&apos;t allow access to that page.
          </AlertDescription>
        </Alert>
      )}
      <h1 className="text-lg font-semibold">Welcome, {user.name}</h1>
      <p className="text-sm text-muted-foreground">
        {ROLE_LABELS[user.role]} ·{" "}
        {LOCATIONS[user.locationId as keyof typeof LOCATIONS]}
      </p>
    </>
  )
}

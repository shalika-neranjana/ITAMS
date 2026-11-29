import type { Metadata } from "next"
import { Query } from "node-appwrite"

import { setBlocked, updateUser } from "@/app/(app)/users/actions"
import { ActionForm } from "@/components/action-form"
import { CheckboxField, SelectField } from "@/components/form-field"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { listRows, type Profile } from "@/lib/appwrite/db"
import { createAdminClient } from "@/lib/appwrite/server"
import { getRoles, requirePermission } from "@/lib/auth/user"
import { ROLE_TEAMS, roleNames, TABLES, type GrantedRole } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"

export const metadata: Metadata = { title: "User Management" }

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  const admin = await requirePermission("system:manage")
  const page = pageNumber((await searchParams).page)
  const [{ rows, total }, locations] = await Promise.all([
    listRows<Profile>(TABLES.profiles, [
      Query.orderAsc("name"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    getLocations(),
  ])
  const { users } = createAdminClient()
  const people = await Promise.all(
    rows.map(async (profile) => {
      const [account, roles] = await Promise.all([
        users.get({ userId: profile.$id }),
        getRoles(profile.$id),
      ])
      return { profile, roles, blocked: !account.status }
    })
  )

  return (
    <>
      <PageHeader
        title="User Management"
        description={`${total} registered. Everyone has the User role.`}
      />
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {people.map(({ profile, roles, blocked }) => (
          <Card key={profile.$id}>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-semibold">{profile.name}</h2>
                  <p className="text-xs break-all text-muted-foreground">
                    {profile.email}
                  </p>
                </div>
                <Badge variant={blocked ? "destructive" : "secondary"}>
                  {blocked ? "Blocked" : roleNames(roles)}
                </Badge>
              </div>
              <ActionForm
                // Remounts when the saved values change.
                key={`${roles.join()}-${profile.locationId}`}
                action={updateUser.bind(null, profile.$id)}
                submitLabel="Save"
              >
                <fieldset className="flex flex-wrap gap-4">
                  <legend className="mb-2 text-xs font-medium">
                    Extra roles
                  </legend>
                  {(Object.keys(ROLE_TEAMS) as GrantedRole[]).map((role) => (
                    <CheckboxField
                      key={role}
                      label={ROLE_TEAMS[role].name}
                      name={`role_${role}`}
                      defaultChecked={roles.includes(role)}
                    />
                  ))}
                </fieldset>
                <SelectField
                  label="Location"
                  name="locationId"
                  id={`location-${profile.$id}`}
                  options={locations}
                  placeholder="Choose a location"
                  defaultValue={profile.locationId}
                  required
                />
              </ActionForm>
              {profile.$id !== admin.id && (
                <ActionForm
                  key={String(blocked)}
                  action={setBlocked.bind(null, profile.$id, !blocked)}
                  submitLabel={blocked ? "Unblock account" : "Block account"}
                  variant={blocked ? "outline" : "destructive"}
                  className="w-fit"
                />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      <Pagination path="/users" params={{}} page={page} total={total} />
    </>
  )
}

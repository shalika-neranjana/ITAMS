import { PencilIcon, SearchXIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { setBlocked, updateUser } from "@/app/(app)/users/actions"
import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-display"
import { FormDialog } from "@/components/form-dialog"
import { CheckboxField, SelectField } from "@/components/form-field"
import { FilterBar } from "@/components/list-controls"
import {
  EmptyState,
  FilterChips,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
  StatusBadge,
} from "@/components/page-parts"
import { buttonVariants } from "@/components/ui/button"
import { listRows, type Profile } from "@/lib/appwrite/db"
import { createAdminClient } from "@/lib/appwrite/server"
import { getRoles, requirePermission } from "@/lib/auth/user"
import { ROLE_TEAMS, roleNames, TABLES, type GrantedRole } from "@/lib/itams"
import { getLocations } from "@/lib/lookups"

export const metadata: Metadata = { title: "User Management" }

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  const admin = await requirePermission("system:manage")
  const search = await searchParams
  const page = pageNumber(search.page)
  const text = typeof search.q === "string" ? search.q.trim().slice(0, 64) : ""
  const [{ rows, total }, locations] = await Promise.all([
    listRows<Profile>(TABLES.profiles, [
      ...(text
        ? [
            Query.or([
              Query.contains("name", text),
              Query.contains("email", text),
            ]),
          ]
        : []),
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
  const params: Record<string, string> = text ? { q: text } : {}

  return (
    <>
      <PageHeader
        title="User Management"
        description={`${total} ${text ? "found" : "registered"}. Everyone has the User role.`}
      />

      <FilterBar
        key={text}
        search={{
          placeholder: "Search name or email",
          defaultValue: text,
          label: "Search users",
        }}
      />
      <FilterChips
        path="/users"
        params={params}
        labels={{ q: text ? `“${text}”` : undefined }}
      />

      {rows.length === 0 && text ? (
        <EmptyState
          icon={SearchXIcon}
          title="No users match"
          description="Check the spelling or search for part of the name."
        >
          <Link
            href="/users"
            className={buttonVariants({ variant: "outline" })}
          >
            Clear search
          </Link>
        </EmptyState>
      ) : (
        <DataTable
          columns={[
            "Name",
            "Roles",
            { label: "Location", className: "hidden md:table-cell" },
            "Account",
            { label: "Actions", srOnly: true, className: "text-right" },
          ]}
          empty="No users registered."
          rows={people.map(({ profile, roles, blocked }) => ({
            key: profile.$id,
            cells: [
              <div key="name" className="min-w-0">
                <p className="font-medium">
                  {profile.name}
                  {profile.$id === admin.id && (
                    <span className="ml-1 text-muted-foreground">(you)</span>
                  )}
                </p>
                <p className="text-xs break-all text-muted-foreground">
                  {profile.email}
                </p>
              </div>,
              roleNames(roles),
              locations[profile.locationId] ?? "—",
              <StatusBadge
                key="status"
                tone={blocked ? "destructive" : "success"}
              >
                {blocked ? "Blocked" : "Active"}
              </StatusBadge>,
              <div key="actions" className="flex justify-end gap-1">
                <FormDialog
                  label="Edit"
                  triggerAriaLabel={` ${profile.name}`}
                  icon={<PencilIcon aria-hidden />}
                  variant="ghost"
                  size="sm"
                  title={`Edit ${profile.name}`}
                  description={profile.email}
                >
                  <ActionForm
                    // Remounts when the saved values change.
                    key={`${roles.join()}-${profile.locationId}`}
                    action={updateUser.bind(null, profile.$id)}
                    submitLabel="Save"
                    successMessage={`${profile.name} updated.`}
                  >
                    <fieldset className="flex flex-col gap-2">
                      <legend className="mb-2 text-xs font-medium">
                        Extra roles
                      </legend>
                      {(Object.keys(ROLE_TEAMS) as GrantedRole[]).map(
                        (role) => (
                          <CheckboxField
                            key={role}
                            label={ROLE_TEAMS[role].name}
                            name={`role_${role}`}
                            id={`role-${role}-${profile.$id}`}
                            defaultChecked={roles.includes(role)}
                          />
                        )
                      )}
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
                </FormDialog>
                {profile.$id !== admin.id && (
                  <ActionForm
                    key={String(blocked)}
                    action={setBlocked.bind(null, profile.$id, !blocked)}
                    submitLabel={blocked ? "Unblock" : "Block"}
                    successMessage={
                      blocked
                        ? `${profile.name} unblocked.`
                        : `${profile.name} blocked.`
                    }
                    variant={blocked ? "outline" : "destructive"}
                    size="sm"
                    confirm={
                      blocked
                        ? {
                            title: `Unblock ${profile.name}?`,
                            description: "They can log in again.",
                          }
                        : {
                            title: `Block ${profile.name}?`,
                            description:
                              "They are signed out and can't log in until unblocked.",
                          }
                    }
                  />
                )}
              </div>,
            ],
          }))}
        />
      )}
      <Pagination path="/users" params={params} page={page} total={total} />
    </>
  )
}

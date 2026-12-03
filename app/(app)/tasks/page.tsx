import {
  ExternalLinkIcon,
  ShieldAlertIcon,
  SquareCheckIcon,
  WrenchIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { completeSetup, handleFault } from "@/app/(app)/requests/actions"
import { ActionForm } from "@/components/action-form"
import { FormDialog } from "@/components/form-dialog"
import { SelectField, TextAreaField } from "@/components/form-field"
import { EmptyState, PageHeader } from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
import { buttonVariants } from "@/components/ui/button"
import { listAllRows, type DeviceRequest } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { ASSET_CONDITIONS, TABLES } from "@/lib/itams"
import { assetsById, getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "IT Tasks" }

function DeviceLink({ id, label }: { id: string; label: string }) {
  return (
    <Link
      href={`/inventory/${id}`}
      className={buttonVariants({ variant: "outline", size: "sm" })}
    >
      <ExternalLinkIcon aria-hidden />
      {label}
    </Link>
  )
}

function Heading({ children, count }: { children: string; count: number }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold">
      {children}
      <span className="bg-muted px-1.5 text-xs font-medium tabular-nums">
        {count}
      </span>
    </h2>
  )
}

export default async function TasksPage() {
  await requirePermission("tasks:handle")
  const [setups, faults, { names }] = await Promise.all([
    listAllRows<DeviceRequest>(TABLES.requests, [
      Query.equal("status", "configuring"),
      Query.orderAsc("$createdAt"),
    ]),
    listAllRows<DeviceRequest>(TABLES.requests, [
      Query.equal("kind", "fault"),
      Query.equal("status", "pending"),
      Query.orderAsc("$createdAt"),
    ]),
    getPeople(),
  ])
  const assets = await assetsById(
    [...setups, ...faults].flatMap((r) => [r.assetId, r.issueAssetId])
  )
  const from = (request: DeviceRequest) =>
    names.get(request.userId) ?? "Unknown user"

  return (
    <>
      <PageHeader
        title="IT Tasks"
        description="Pending technical work, oldest first"
      />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section className="flex flex-col gap-3">
          <Heading count={setups.length}>Devices to set up</Heading>
          {setups.length === 0 && (
            <EmptyState
              icon={WrenchIcon}
              title="Nothing to set up"
              description="Approved devices that need configuring appear here."
            />
          )}
          {setups.map((request) => (
            <RequestCard
              key={request.$id}
              request={request}
              assets={assets}
              from={from(request)}
            >
              <FormDialog
                label="Setup complete"
                icon={<SquareCheckIcon aria-hidden />}
                size="sm"
                title="Mark setup complete?"
              >
                <ActionForm
                  action={completeSetup.bind(null, request.$id)}
                  submitLabel="Setup complete"
                  successMessage="Setup marked complete."
                >
                  <TextAreaField
                    label="Note"
                    hint="Optional."
                    name="note"
                    id={`setup-${request.$id}`}
                    maxLength={1000}
                  />
                </ActionForm>
              </FormDialog>
              {request.issueAssetId && (
                <DeviceLink
                  id={request.issueAssetId}
                  label="Set hostname and IP"
                />
              )}
            </RequestCard>
          ))}
        </section>

        <section className="flex flex-col gap-3">
          <Heading count={faults.length}>Fault reports</Heading>
          {faults.length === 0 && (
            <EmptyState
              icon={ShieldAlertIcon}
              title="No open fault reports"
              description="Faults that users report appear here."
            />
          )}
          {faults.map((request) => (
            <RequestCard
              key={request.$id}
              request={request}
              assets={assets}
              from={from(request)}
            >
              <FormDialog
                label="Record work"
                icon={<WrenchIcon aria-hidden />}
                size="sm"
                title="Record the work done"
              >
                <ActionForm
                  action={handleFault.bind(null, request.$id)}
                  submitLabel="Save"
                  successMessage="Fault report updated."
                >
                  <SelectField
                    label="Outcome"
                    name="outcome"
                    id={`outcome-${request.$id}`}
                    options={{
                      repairing: "Under repair (keep open)",
                      resolved: "Resolved (close report)",
                    }}
                  />
                  <SelectField
                    label="Condition now"
                    name="condition"
                    id={`condition-${request.$id}`}
                    options={ASSET_CONDITIONS}
                    placeholder="Choose a condition"
                    required
                  />
                  <TextAreaField
                    label="What was done"
                    name="note"
                    id={`fault-${request.$id}`}
                    maxLength={1000}
                    required
                  />
                </ActionForm>
              </FormDialog>
              {request.assetId && (
                <DeviceLink id={request.assetId} label="Open device" />
              )}
            </RequestCard>
          ))}
        </section>
      </div>
    </>
  )
}

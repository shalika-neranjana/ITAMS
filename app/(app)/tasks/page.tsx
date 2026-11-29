import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { completeSetup, handleFault } from "@/app/(app)/requests/actions"
import { ActionForm } from "@/components/action-form"
import { SelectField, TextAreaField } from "@/components/form-field"
import { PageHeader } from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
import { listAllRows, type DeviceRequest } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { ASSET_CONDITIONS, TABLES } from "@/lib/itams"
import { assetsById, getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "IT Tasks" }

function DeviceLink({ id }: { id: string }) {
  return (
    <Link href={`/inventory/${id}`} className="w-fit text-link underline">
      Open device to set its hostname and IP address
    </Link>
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
      <PageHeader title="IT Tasks" description="Pending technical work" />

      <h2 className="text-sm font-semibold">Devices to set up</h2>
      {setups.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nothing is waiting for setup.
        </p>
      )}
      <div className="flex max-w-2xl flex-col gap-3">
        {setups.map((request) => (
          <RequestCard
            key={request.$id}
            request={request}
            assets={assets}
            from={from(request)}
          >
            {request.issueAssetId && <DeviceLink id={request.issueAssetId} />}
            <ActionForm
              action={completeSetup.bind(null, request.$id)}
              submitLabel="Setup complete"
            >
              <TextAreaField
                label="Note (optional)"
                name="note"
                id={`setup-${request.$id}`}
                maxLength={1000}
              />
            </ActionForm>
          </RequestCard>
        ))}
      </div>

      <h2 className="text-sm font-semibold">Fault reports</h2>
      {faults.length === 0 && (
        <p className="text-sm text-muted-foreground">No open fault reports.</p>
      )}
      <div className="flex max-w-2xl flex-col gap-3">
        {faults.map((request) => (
          <RequestCard
            key={request.$id}
            request={request}
            assets={assets}
            from={from(request)}
          >
            {request.assetId && <DeviceLink id={request.assetId} />}
            <ActionForm
              action={handleFault.bind(null, request.$id)}
              submitLabel="Save"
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
          </RequestCard>
        ))}
      </div>
    </>
  )
}

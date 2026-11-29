import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import {
  approveRequest,
  declineRequest,
  issueRequest,
} from "@/app/(app)/requests/actions"
import { ActionForm } from "@/components/action-form"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
} from "@/components/form-field"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
import { buttonVariants } from "@/components/ui/button"
import {
  listAllRows,
  listRows,
  type Asset,
  type DeviceRequest,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { TYPES } from "@/lib/catalog"
import { OPEN_STATUSES, TABLES } from "@/lib/itams"
import { assetsById, deviceName, getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "Requests" }

export default async function RequestsPage({
  searchParams,
}: PageProps<"/requests">) {
  await requirePermission("requests:handle")
  const search = await searchParams
  const page = pageNumber(search.page)
  const history = search.show === "closed"

  const [{ rows, total }, available, { names }] = await Promise.all([
    listRows<DeviceRequest>(TABLES.requests, [
      Query.equal("kind", ["new", "replacement"]),
      Query.equal(
        "status",
        history ? ["completed", "declined", "cancelled"] : OPEN_STATUSES
      ),
      history ? Query.orderDesc("$createdAt") : Query.orderAsc("$createdAt"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    listAllRows<Asset>(TABLES.assets, [
      Query.equal("status", "available"),
      Query.isNull("archivedAt"),
      Query.orderAsc("assetTag"),
    ]),
    getPeople(),
  ])
  const assets = await assetsById(
    rows.flatMap((r) => [r.assetId, r.issueAssetId])
  )

  return (
    <>
      <PageHeader
        title="Requests"
        description={
          history ? "Closed requests" : "Open device requests, oldest first"
        }
      >
        <Link
          href={history ? "/requests" : "/requests?show=closed"}
          className={buttonVariants({ variant: "outline" })}
        >
          {history ? "Show open" : "Show closed"}
        </Link>
      </PageHeader>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">No requests here.</p>
      )}
      <div className="flex max-w-2xl flex-col gap-3">
        {rows.map((request) => {
          const matching = available.filter(
            (a) => a.type === request.type && !a.requestId && !a.assignedUserId
          )
          return (
            <RequestCard
              key={request.$id}
              request={request}
              assets={assets}
              from={names.get(request.userId) ?? "Unknown user"}
            >
              {request.status === "pending" && (
                <>
                  {matching.length === 0 ? (
                    <p className="text-muted-foreground">
                      No available{" "}
                      {request.type
                        ? TYPES[request.type].label.toLowerCase()
                        : "device"}{" "}
                      to reserve.
                    </p>
                  ) : (
                    <ActionForm
                      action={approveRequest.bind(null, request.$id)}
                      submitLabel="Approve and reserve"
                    >
                      <SelectField
                        label="Device to reserve"
                        name="assetId"
                        id={`asset-${request.$id}`}
                        options={matching.map((a): [string, string] => [
                          a.$id,
                          deviceName(a),
                        ])}
                        placeholder="Choose a device"
                        required
                      />
                      <TextAreaField
                        label="Note to the user (optional)"
                        name="note"
                        id={`note-${request.$id}`}
                        maxLength={1000}
                      />
                      <CheckboxField
                        label="Needs configuration: send to the IT Branch first"
                        name="needsSetup"
                        defaultChecked={
                          request.type !== null &&
                          ["computing", "network", "printing"].includes(
                            TYPES[request.type].category
                          )
                        }
                      />
                    </ActionForm>
                  )}
                </>
              )}
              {request.status === "ready" && (
                <ActionForm
                  action={issueRequest.bind(null, request.$id)}
                  submitLabel="Issue to user"
                  className="w-fit"
                />
              )}
              {!history && (
                <details>
                  <summary className="cursor-pointer text-xs">Decline</summary>
                  <ActionForm
                    action={declineRequest.bind(null, request.$id)}
                    submitLabel="Decline request"
                    variant="destructive"
                    className="pt-3"
                  >
                    <TextAreaField
                      label="Reason for declining"
                      name="note"
                      id={`decline-${request.$id}`}
                      maxLength={1000}
                      required
                    />
                  </ActionForm>
                </details>
              )}
            </RequestCard>
          )
        })}
      </div>
      <Pagination
        path="/requests"
        params={history ? { show: "closed" } : {}}
        page={page}
        total={total}
      />
    </>
  )
}

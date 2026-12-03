import { CheckIcon, InboxIcon, XIcon } from "lucide-react"
import type { Metadata } from "next"
import { Query } from "node-appwrite"

import {
  approveRequest,
  declineRequest,
  issueRequest,
} from "@/app/(app)/requests/actions"
import { ActionForm } from "@/components/action-form"
import { FormDialog } from "@/components/form-dialog"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
} from "@/components/form-field"
import {
  EmptyState,
  LinkTabs,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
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
          history
            ? "Closed requests, newest first"
            : "Open device requests, oldest first"
        }
      />

      <LinkTabs
        label="Requests"
        active={history ? "closed" : "open"}
        tabs={[
          {
            key: "open",
            href: "/requests",
            label: "Open",
            ...(history ? {} : { count: total }),
          },
          { key: "closed", href: "/requests?show=closed", label: "Closed" },
        ]}
      />

      {rows.length === 0 && (
        <EmptyState
          icon={InboxIcon}
          title={history ? "No closed requests" : "All caught up"}
          description={
            history
              ? "Completed, declined and cancelled requests appear here."
              : "There are no device requests waiting for a decision."
          }
        />
      )}
      <div className="flex max-w-3xl flex-col gap-3">
        {rows.map((request) => {
          const matching = available.filter(
            (a) => a.type === request.type && !a.requestId && !a.assignedUserId
          )
          const from = names.get(request.userId) ?? "Unknown user"
          const what = request.type
            ? TYPES[request.type].label.toLowerCase()
            : "device"
          return (
            <RequestCard
              key={request.$id}
              request={request}
              assets={assets}
              from={from}
            >
              {request.status === "pending" &&
                (matching.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No available {what} to reserve.
                  </p>
                ) : (
                  <FormDialog
                    label="Approve"
                    icon={<CheckIcon aria-hidden />}
                    size="sm"
                    title="Approve and reserve a device"
                    description={`For ${from}. ${matching.length} available ${matching.length === 1 ? "match" : "matches"}.`}
                  >
                    <ActionForm
                      action={approveRequest.bind(null, request.$id)}
                      submitLabel="Approve and reserve"
                      successMessage="Request approved."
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
                        label="Note to the user"
                        hint="Optional. The user sees it with the request."
                        name="note"
                        id={`note-${request.$id}`}
                        maxLength={1000}
                      />
                      <CheckboxField
                        label="Needs configuration: send to the IT Branch first"
                        name="needsSetup"
                        id={`setup-${request.$id}`}
                        defaultChecked={
                          request.type !== null &&
                          ["computing", "network", "printing"].includes(
                            TYPES[request.type].category
                          )
                        }
                      />
                    </ActionForm>
                  </FormDialog>
                ))}
              {request.status === "ready" && (
                <ActionForm
                  action={issueRequest.bind(null, request.$id)}
                  submitLabel="Issue to user"
                  successMessage="Device issued."
                  size="sm"
                  confirm={{
                    title: `Issue the device to ${from}?`,
                    description: "It becomes assigned to them.",
                  }}
                />
              )}
              {!history && (
                <FormDialog
                  label="Decline"
                  icon={<XIcon aria-hidden />}
                  variant="ghost"
                  size="sm"
                  triggerClassName="text-destructive hover:text-destructive"
                  title="Decline this request?"
                  description={`${from} is told the reason.`}
                >
                  <ActionForm
                    action={declineRequest.bind(null, request.$id)}
                    submitLabel="Decline request"
                    successMessage="Request declined."
                    variant="destructive"
                  >
                    <TextAreaField
                      label="Reason for declining"
                      name="note"
                      id={`decline-${request.$id}`}
                      maxLength={1000}
                      required
                    />
                  </ActionForm>
                </FormDialog>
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

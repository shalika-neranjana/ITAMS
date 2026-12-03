import { PackageCheckIcon } from "lucide-react"
import type { Metadata } from "next"
import { Query } from "node-appwrite"

import { receiveReturn } from "@/app/(app)/requests/actions"
import { ActionForm } from "@/components/action-form"
import { FormDialog } from "@/components/form-dialog"
import { SelectField, TextAreaField } from "@/components/form-field"
import {
  EmptyState,
  LinkTabs,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
import { listRows, type DeviceRequest } from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { ASSET_CONDITIONS, TABLES } from "@/lib/itams"
import { assetsById, getPeople } from "@/lib/requests"

export const metadata: Metadata = { title: "Returns" }

export default async function ReturnsPage({
  searchParams,
}: PageProps<"/returns">) {
  await requirePermission("requests:handle")
  const search = await searchParams
  const page = pageNumber(search.page)
  const history = search.show === "closed"

  const [{ rows, total }, { names }] = await Promise.all([
    listRows<DeviceRequest>(TABLES.requests, [
      Query.equal("kind", "return"),
      Query.equal("status", history ? ["completed", "cancelled"] : ["pending"]),
      history ? Query.orderDesc("$createdAt") : Query.orderAsc("$createdAt"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    getPeople(),
  ])
  const assets = await assetsById(rows.map((r) => r.assetId))

  return (
    <>
      <PageHeader
        title="Returns"
        description={
          history
            ? "Closed returns, newest first"
            : "Confirm each device once you have it in hand."
        }
      />

      <LinkTabs
        label="Returns"
        active={history ? "closed" : "waiting"}
        tabs={[
          {
            key: "waiting",
            href: "/returns",
            label: "Waiting",
            ...(history ? {} : { count: total }),
          },
          { key: "closed", href: "/returns?show=closed", label: "Closed" },
        ]}
      />

      {rows.length === 0 && (
        <EmptyState
          icon={PackageCheckIcon}
          title={history ? "No closed returns" : "Nothing to receive"}
          description={
            history
              ? "Received and cancelled returns appear here."
              : "Returns that users start appear here."
          }
        />
      )}
      <div className="flex max-w-3xl flex-col gap-3">
        {rows.map((request) => (
          <RequestCard
            key={request.$id}
            request={request}
            assets={assets}
            from={names.get(request.userId) ?? "Unknown user"}
          >
            {!history && (
              <FormDialog
                label="Mark received"
                icon={<PackageCheckIcon aria-hidden />}
                size="sm"
                title="Receive the returned device"
                description="Record its condition now that you have it in hand."
              >
                <ActionForm
                  action={receiveReturn.bind(null, request.$id)}
                  submitLabel="Accept and mark received"
                  successMessage="Return received."
                >
                  <SelectField
                    label="Condition on receipt"
                    name="condition"
                    id={`condition-${request.$id}`}
                    options={ASSET_CONDITIONS}
                    placeholder="Choose a condition"
                    required
                  />
                  <TextAreaField
                    label="Note"
                    hint="Optional."
                    name="note"
                    id={`note-${request.$id}`}
                    maxLength={1000}
                  />
                </ActionForm>
              </FormDialog>
            )}
          </RequestCard>
        ))}
      </div>
      <Pagination
        path="/returns"
        params={history ? { show: "closed" } : {}}
        page={page}
        total={total}
      />
    </>
  )
}

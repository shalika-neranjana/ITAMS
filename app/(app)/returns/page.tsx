import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { receiveReturn } from "@/app/(app)/requests/actions"
import { ActionForm } from "@/components/action-form"
import { SelectField, TextAreaField } from "@/components/form-field"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
import { buttonVariants } from "@/components/ui/button"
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
            ? "Closed returns"
            : "Confirm each device once you have it in hand."
        }
      >
        <Link
          href={history ? "/returns" : "/returns?show=closed"}
          className={buttonVariants({ variant: "outline" })}
        >
          {history ? "Show waiting" : "Show closed"}
        </Link>
      </PageHeader>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">No returns here.</p>
      )}
      <div className="flex max-w-2xl flex-col gap-3">
        {rows.map((request) => (
          <RequestCard
            key={request.$id}
            request={request}
            assets={assets}
            from={names.get(request.userId) ?? "Unknown user"}
          >
            {!history && (
              <ActionForm
                action={receiveReturn.bind(null, request.$id)}
                submitLabel="Accept and mark received"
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
                  label="Note (optional)"
                  name="note"
                  id={`note-${request.$id}`}
                  maxLength={1000}
                />
              </ActionForm>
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

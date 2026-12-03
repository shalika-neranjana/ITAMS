import { ClipboardListIcon } from "lucide-react"
import { Query } from "node-appwrite"

import { cancelRequest } from "@/app/(app)/my-requests/actions"
import { ActionForm } from "@/components/action-form"
import {
  EmptyState,
  PAGE_SIZE,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { RequestCard } from "@/components/request-list"
import { listRows, type DeviceRequest } from "@/lib/appwrite/db"
import { TABLES, type RequestKind } from "@/lib/itams"
import { assetsById } from "@/lib/requests"

/** The signed-in user's requests of these kinds, newest first. */
export async function MyRequestList({
  userId,
  kinds,
  path,
  page: rawPage,
  empty,
  emptyAction,
}: {
  userId: string
  kinds: RequestKind[]
  path: string
  page: string | string[] | undefined
  empty: { title: string; description: string }
  emptyAction?: React.ReactNode
}) {
  const page = pageNumber(rawPage)
  const { rows, total } = await listRows<DeviceRequest>(TABLES.requests, [
    Query.equal("userId", userId),
    Query.equal("kind", kinds),
    Query.orderDesc("$createdAt"),
    Query.limit(PAGE_SIZE),
    Query.offset((page - 1) * PAGE_SIZE),
  ])
  const assets = await assetsById(
    rows.flatMap((r) => [r.assetId, r.issueAssetId])
  )

  return (
    <>
      {rows.length === 0 && (
        <EmptyState icon={ClipboardListIcon} {...empty}>
          {emptyAction}
        </EmptyState>
      )}
      <div className="flex max-w-3xl flex-col gap-3">
        {rows.map((request) => (
          <RequestCard key={request.$id} request={request} assets={assets}>
            {request.status === "pending" && (
              <ActionForm
                action={cancelRequest.bind(null, request.$id)}
                submitLabel="Cancel request"
                successMessage="Request cancelled."
                variant="outline"
                size="sm"
                confirm={{
                  title: "Cancel this request?",
                  description: "You can make a new request later.",
                  confirmLabel: "Cancel request",
                  cancelLabel: "Keep request",
                }}
              />
            )}
          </RequestCard>
        ))}
      </div>
      <Pagination path={path} params={{}} page={page} total={total} />
    </>
  )
}

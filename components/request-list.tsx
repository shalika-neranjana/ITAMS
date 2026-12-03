import { LaptopIcon, MessageSquareIcon, UserIcon } from "lucide-react"

import { StatusBadge } from "@/components/page-parts"
import { Card, CardContent } from "@/components/ui/card"
import type { Asset, DeviceRequest } from "@/lib/appwrite/db"
import { formatDateTime } from "@/lib/format"
import { REQUEST_STATUSES, type RequestStatus } from "@/lib/itams"
import { deviceName, requestTitle } from "@/lib/requests"

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const tone = {
    pending: "warning",
    configuring: "info",
    ready: "success",
    completed: "secondary",
    declined: "destructive",
    cancelled: "secondary",
  } as const
  return (
    <StatusBadge tone={tone[status]}>{REQUEST_STATUSES[status]}</StatusBadge>
  )
}

/** One request, with whatever the viewer can do about it. */
export function RequestCard({
  request,
  assets,
  from,
  children,
}: {
  request: DeviceRequest
  assets: Map<string, Asset>
  /** The requester, shown to staff. */
  from?: string
  children?: React.ReactNode
}) {
  const device = request.assetId ? assets.get(request.assetId) : undefined
  const issue = request.issueAssetId
    ? assets.get(request.issueAssetId)
    : undefined

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-semibold">{requestTitle(request, device)}</h2>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              {from && (
                <span className="flex items-center gap-1">
                  <UserIcon aria-hidden className="size-3" />
                  {from}
                </span>
              )}
              <time dateTime={request.$createdAt}>
                {formatDateTime(request.$createdAt)}
              </time>
            </p>
          </div>
          <RequestStatusBadge status={request.status} />
        </div>
        {(device || issue) && (
          <dl className="grid gap-1 text-xs">
            {device && (
              <div className="flex items-center gap-2">
                <LaptopIcon
                  aria-hidden
                  className="size-3.5 text-muted-foreground"
                />
                <dt className="text-muted-foreground">Current device:</dt>
                <dd>{deviceName(device)}</dd>
              </div>
            )}
            {issue && (
              <div className="flex items-center gap-2">
                <LaptopIcon
                  aria-hidden
                  className="size-3.5 text-muted-foreground"
                />
                <dt className="text-muted-foreground">Device to collect:</dt>
                <dd>{deviceName(issue)}</dd>
              </div>
            )}
          </dl>
        )}
        <p className="whitespace-pre-line">{request.reason}</p>
        {request.note && (
          <p className="flex gap-2 border-l-2 border-primary/40 bg-muted/40 py-2 pr-2 pl-3 text-xs whitespace-pre-line">
            <MessageSquareIcon
              aria-hidden
              className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            />
            {request.note}
          </p>
        )}
        {children && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            {children}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

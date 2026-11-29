import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { Asset, DeviceRequest } from "@/lib/appwrite/db"
import { formatDateTime } from "@/lib/format"
import { REQUEST_STATUSES, type RequestStatus } from "@/lib/itams"
import { deviceName, requestTitle } from "@/lib/requests"

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const variant = {
    pending: "outline",
    configuring: "outline",
    ready: "default",
    completed: "secondary",
    declined: "destructive",
    cancelled: "secondary",
  } as const
  return <Badge variant={variant[status]}>{REQUEST_STATUSES[status]}</Badge>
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
          <div>
            <h2 className="font-semibold">{requestTitle(request, device)}</h2>
            <p className="text-xs text-muted-foreground">
              {from ? `${from} · ` : ""}
              {formatDateTime(request.$createdAt)}
            </p>
          </div>
          <RequestStatusBadge status={request.status} />
        </div>
        {device && <p>Current device: {deviceName(device)}</p>}
        {issue && <p>Device to collect: {deviceName(issue)}</p>}
        <p className="whitespace-pre-line">{request.reason}</p>
        {request.note && (
          <p className="border-l-2 pl-3 whitespace-pre-line">{request.note}</p>
        )}
        {children}
      </CardContent>
    </Card>
  )
}

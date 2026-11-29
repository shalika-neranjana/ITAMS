import type { Metadata } from "next"
import { Query } from "node-appwrite"

import {
  markAllRead,
  openNotification,
} from "@/app/(app)/notifications/actions"
import { ActionForm } from "@/components/action-form"
import {
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { listRows, type Notification } from "@/lib/appwrite/db"
import { requireUser } from "@/lib/auth/user"
import { formatDateTime } from "@/lib/format"
import { TABLES } from "@/lib/itams"
import { unreadCount } from "@/lib/notifications"

export const metadata: Metadata = { title: "Notifications" }

export default async function NotificationsPage({
  searchParams,
}: PageProps<"/notifications">) {
  const user = await requireUser()
  const page = pageNumber((await searchParams).page)
  const [{ rows, total }, unread] = await Promise.all([
    listRows<Notification>(TABLES.notifications, [
      Query.equal("userId", user.id),
      Query.orderDesc("$createdAt"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    unreadCount(user.id),
  ])

  return (
    <>
      <PageHeader title="Notifications" description={`${unread} unread`}>
        {unread > 0 && (
          <ActionForm
            action={markAllRead}
            submitLabel="Mark all as read"
            variant="outline"
          />
        )}
      </PageHeader>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          You have no notifications.
        </p>
      )}
      <ul className="flex max-w-2xl flex-col divide-y border-y empty:hidden">
        {rows.map((item) => (
          <li
            key={item.$id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0 text-sm">
              <p className="flex items-center gap-2 font-medium">
                {item.title}
                {!item.readAt && <Badge>New</Badge>}
              </p>
              <p>{item.body}</p>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(item.$createdAt)}
              </p>
            </div>
            <form action={openNotification.bind(null, item.$id)}>
              <Button type="submit" variant="outline" size="sm">
                Open
              </Button>
            </form>
          </li>
        ))}
      </ul>
      <Pagination path="/notifications" params={{}} page={page} total={total} />
    </>
  )
}

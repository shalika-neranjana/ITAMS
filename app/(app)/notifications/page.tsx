import { BellIcon, ChevronRightIcon } from "lucide-react"
import type { Metadata } from "next"
import { Query } from "node-appwrite"

import {
  markAllRead,
  openNotification,
} from "@/app/(app)/notifications/actions"
import { ActionForm } from "@/components/action-form"
import {
  EmptyState,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"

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
            successMessage="All notifications marked as read."
            variant="outline"
          />
        )}
      </PageHeader>

      {rows.length === 0 && (
        <EmptyState
          icon={BellIcon}
          title="You're all caught up"
          description="Updates about your devices and requests appear here."
        />
      )}
      <ul className="flex max-w-3xl flex-col divide-y border bg-card empty:hidden">
        {rows.map((item) => (
          <li key={item.$id}>
            <form action={openNotification.bind(null, item.$id)}>
              <button
                type="submit"
                className="group flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted focus-visible:outline-none"
              >
                <span
                  aria-hidden
                  className={
                    item.readAt
                      ? "mt-1.5 size-2 shrink-0"
                      : "mt-1.5 size-2 shrink-0 bg-primary"
                  }
                />
                <span className="min-w-0 flex-1 text-sm">
                  <span
                    className={
                      item.readAt
                        ? "block text-muted-foreground"
                        : "block font-semibold"
                    }
                  >
                    {item.title}
                    {!item.readAt && <span className="sr-only"> (new)</span>}
                  </span>
                  <span className="block text-xs">{item.body}</span>
                  <time
                    dateTime={item.$createdAt}
                    className="mt-1 block text-xs text-muted-foreground"
                  >
                    {formatDateTime(item.$createdAt)}
                  </time>
                </span>
                <ChevronRightIcon
                  aria-hidden
                  className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
              </button>
            </form>
          </li>
        ))}
      </ul>
      <Pagination path="/notifications" params={{}} page={page} total={total} />
    </>
  )
}

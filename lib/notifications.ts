import "server-only"

import { Query } from "node-appwrite"

import { listRows, type Notification } from "@/lib/appwrite/db"
import { TABLES } from "@/lib/itams"

export async function unreadCount(userId: string) {
  const { total } = await listRows<Notification>(TABLES.notifications, [
    Query.equal("userId", userId),
    Query.isNull("readAt"),
    Query.limit(1),
  ])
  return total
}

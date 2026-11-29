import { getCurrentUser } from "@/lib/auth/user"
import { unreadCount } from "@/lib/notifications"

/** The signed-in user's unread count, for the menu. */
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return new Response(null, { status: 401 })
  return Response.json(
    { count: await unreadCount(user.id) },
    { headers: { "Cache-Control": "private, no-store" } }
  )
}

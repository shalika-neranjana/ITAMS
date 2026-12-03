import type { Metadata } from "next"

import { MyRequestList } from "@/components/my-request-page"
import { PageHeader } from "@/components/page-parts"
import { requireUser } from "@/lib/auth/user"

export const metadata: Metadata = { title: "My Returns" }

export default async function MyReturnsPage({
  searchParams,
}: PageProps<"/my-returns">) {
  const user = await requireUser()
  const { page } = await searchParams

  return (
    <>
      <PageHeader
        title="My Returns"
        description="A device stays assigned to you until the store receives it."
      />
      <MyRequestList
        userId={user.id}
        kinds={["return"]}
        path="/my-returns"
        page={page}
        empty={{
          title: "No returns",
          description:
            "To give a device back, open it from My Devices and choose Request return.",
        }}
      />
    </>
  )
}

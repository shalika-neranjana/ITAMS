import type { Metadata } from "next"

import { requestDevice } from "@/app/(app)/my-requests/actions"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { SelectField, TextAreaField } from "@/components/form-field"
import { MyRequestList } from "@/components/my-request-page"
import { PageHeader } from "@/components/page-parts"
import { requireUser } from "@/lib/auth/user"
import { typeGroups } from "@/lib/catalog"
import { getDisabledTypes } from "@/lib/lookups"

export const metadata: Metadata = { title: "My Requests" }

export default async function MyRequestsPage({
  searchParams,
}: PageProps<"/my-requests">) {
  const user = await requireUser()
  const { page } = await searchParams
  const disabled = await getDisabledTypes()

  return (
    <>
      <PageHeader
        title="My Requests"
        description="New devices, replacements and fault reports"
      />
      <div className="max-w-2xl" id="new">
        <Section title="Request a new device">
          <ActionForm
            action={requestDevice}
            submitLabel="Send request"
            resetOnSuccess
          >
            <SelectField
              label="Device type"
              name="type"
              groups={typeGroups("individual", disabled)}
              placeholder="Choose a type"
              required
            />
            <TextAreaField
              label="Why do you need it?"
              name="reason"
              maxLength={1000}
              required
            />
          </ActionForm>
        </Section>
      </div>
      <h2 className="text-sm font-semibold">History</h2>
      <MyRequestList
        userId={user.id}
        kinds={["new", "replacement", "fault"]}
        path="/my-requests"
        page={page}
        empty="You haven't made any requests."
      />
    </>
  )
}

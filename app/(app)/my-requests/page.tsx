import { PlusIcon } from "lucide-react"
import type { Metadata } from "next"

import { requestDevice } from "@/app/(app)/my-requests/actions"
import { ActionForm } from "@/components/action-form"
import { FormDialog } from "@/components/form-dialog"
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
  const search = await searchParams
  const disabled = await getDisabledTypes()
  // Linked to from elsewhere to start a request at once.
  const start = search.new === "1"

  const newRequest = (variant: "default" | "outline") => (
    <FormDialog
      key={String(start)}
      label="Request a device"
      icon={<PlusIcon aria-hidden />}
      variant={variant}
      title="Request a new device"
      description="The store reviews your request and lets you know."
      defaultOpen={start && variant === "default"}
    >
      <ActionForm
        action={requestDevice}
        submitLabel="Send request"
        successMessage="Request sent."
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
    </FormDialog>
  )

  return (
    <>
      <PageHeader
        title="My Requests"
        description="New devices, replacements and fault reports"
      >
        {newRequest("default")}
      </PageHeader>
      <MyRequestList
        userId={user.id}
        kinds={["new", "replacement", "fault"]}
        path="/my-requests"
        page={search.page}
        empty={{
          title: "No requests yet",
          description:
            "Request a new device here. Report faults or ask for a replacement from My Devices.",
        }}
        emptyAction={newRequest("outline")}
      />
    </>
  )
}

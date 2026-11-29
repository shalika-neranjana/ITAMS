import type { Metadata } from "next"

import { saveSignupDomain } from "@/app/(app)/settings/actions"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { TextField } from "@/components/form-field"
import { PageHeader } from "@/components/page-parts"
import { requirePermission } from "@/lib/auth/user"
import { getSetting, SETTINGS } from "@/lib/lookups"

export const metadata: Metadata = { title: "Settings" }

export default async function SettingsPage() {
  await requirePermission("system:manage")
  const domain = await getSetting(SETTINGS.signupDomain)
  const fallback = process.env.SIGNUP_EMAIL_DOMAIN?.trim()

  return (
    <>
      <PageHeader title="Settings" description="System configuration" />
      <div className="max-w-lg">
        <Section title="Sign-up">
          <p className="text-muted-foreground">
            Limit new accounts to one email domain. Leave empty to{" "}
            {fallback
              ? `use ${fallback} from the server configuration.`
              : "accept any email address."}
          </p>
          <ActionForm action={saveSignupDomain} submitLabel="Save">
            <TextField
              label="Email domain"
              name="domain"
              maxLength={253}
              placeholder="nipo.gov.lk"
              defaultValue={domain ?? ""}
            />
          </ActionForm>
        </Section>
      </div>
    </>
  )
}

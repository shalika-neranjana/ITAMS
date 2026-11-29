# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button";
```

## NIPO ITAMS setup

1. Fill in `.env`: `NEXT_PUBLIC_APPWRITE_ENDPOINT`, `NEXT_PUBLIC_APPWRITE_PROJECT_ID` and `APPWRITE_API_KEY`.
   Optionally set `SIGNUP_EMAIL_DOMAIN` (for example `nipo.gov.lk`) to limit who can sign up.
2. Create the database, role teams and divisions: `pnpm appwrite:setup`
3. Start the app with `pnpm dev` and sign up.
4. Give the first user the Admin role: `pnpm appwrite:role <email> admin`

Roles are `admin`, `it`, `store` and `normal`. Inventory is visible to Store, IT and Admin
(IT is read-only). The IP Tracker is for IT and Admin.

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
4. Make the first user an Administrator: `pnpm appwrite:role <email> admin`

Run `pnpm appwrite:setup` again after pulling schema changes; it upgrades existing tables.

## Roles

Everyone who signs up is a **User**. Administrators grant the other roles on the User Management
page, and one person can hold several. The command above sets the exact list of extra roles, for
example `pnpm appwrite:role <email> manager store_manager`.

| Role          | Appwrite team | Adds                                                              |
| ------------- | ------------- | ----------------------------------------------------------------- |
| User          | none          | Own devices, requests, returns and notifications                  |
| Manager       | `it`          | Add, edit and archive devices, IP addresses and hostnames, IT Tasks |
| Store Manager | `store`       | Requests, returns, issuing devices, stock and movement history    |
| Administrator | `admin`       | Everything, plus users, lists, categories, audit logs and settings |

## Request flow

A user asks for a device; a Store Manager approves it and reserves one. If it needs configuration it
goes to IT Tasks first. The user is notified when it is ready, and the store issues it. A returned
device stays assigned until the store marks it received.

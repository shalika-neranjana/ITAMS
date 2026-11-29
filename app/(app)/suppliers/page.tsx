import type { Metadata } from "next"

import { LookupPage } from "@/components/lookup-page"

export const metadata: Metadata = { title: "Suppliers" }

export default function SuppliersPage() {
  return <LookupPage list="suppliers" />
}

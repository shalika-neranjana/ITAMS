import type { Metadata } from "next"

import { LookupPage } from "@/components/lookup-page"

export const metadata: Metadata = { title: "Locations" }

export default function LocationsPage() {
  return <LookupPage list="locations" />
}

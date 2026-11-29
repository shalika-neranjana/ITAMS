import type { Metadata } from "next"

import { LookupPage } from "@/components/lookup-page"

export const metadata: Metadata = { title: "Brands" }

export default function BrandsPage() {
  return <LookupPage list="brands" />
}

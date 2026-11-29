import { redirect } from "next/navigation"

export default function Page() {
  // The dashboard sends signed-out visitors to the login page.
  redirect("/dashboard")
}

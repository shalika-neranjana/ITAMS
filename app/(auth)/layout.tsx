import { Brand } from "@/components/brand"

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <Brand />
      <div className="w-full max-w-sm">{children}</div>
    </main>
  )
}

import { Brand } from "@/components/brand"

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center gap-8 bg-muted/40 p-4">
      {/* A faint grid behind the form. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] mask-[radial-gradient(ellipse_at_center,black,transparent_70%)] bg-size-[2.5rem_2.5rem]"
      />
      <div className="relative">
        <Brand />
      </div>
      <div className="relative w-full max-w-sm shadow-sm">{children}</div>
      <p className="relative text-xs text-muted-foreground">
        National Intellectual Property Office of Sri Lanka
      </p>
    </main>
  )
}

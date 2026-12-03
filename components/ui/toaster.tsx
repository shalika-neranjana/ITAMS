"use client"

import { Toast } from "@base-ui/react/toast"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

type ToastType = "success" | "error" | "warning" | "info"

const manager = Toast.createToastManager()

function show(type: ToastType, title: string, description?: string) {
  return manager.add({
    type,
    title,
    description,
    // Errors stay a little longer so they can be read.
    timeout: type === "error" ? 8000 : 4000,
    priority: type === "error" ? "high" : "low",
  })
}

/** Brief feedback that doesn't interrupt the page. Call from client code. */
export const toast = {
  success: (title: string, description?: string) =>
    show("success", title, description),
  error: (title: string, description?: string) =>
    show("error", title, description),
  warning: (title: string, description?: string) =>
    show("warning", title, description),
  info: (title: string, description?: string) =>
    show("info", title, description),
}

const ICONS = {
  success: [CircleCheckIcon, "text-success"],
  error: [CircleAlertIcon, "text-destructive"],
  warning: [TriangleAlertIcon, "text-warning"],
  info: [InfoIcon, "text-info"],
} as const

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((item) => {
    const [Icon, color] =
      ICONS[(item.type as ToastType) ?? "info"] ?? ICONS.info
    return (
      <Toast.Root
        key={item.id}
        toast={item}
        className={cn(
          "pointer-events-auto relative w-full border bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/5 transition-all duration-300 ease-out select-none",
          "data-ending-style:translate-x-4 data-ending-style:opacity-0 data-limited:hidden data-starting-style:translate-y-4 data-starting-style:opacity-0"
        )}
      >
        <Toast.Content className="flex items-start gap-3 p-3 pr-10">
          <Icon aria-hidden className={cn("mt-px size-4 shrink-0", color)} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <Toast.Title className="text-xs font-semibold" />
            <Toast.Description className="text-xs text-muted-foreground" />
          </div>
          <Toast.Close
            aria-label="Dismiss"
            className="absolute top-2 right-2 flex size-6 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
          >
            <XIcon aria-hidden className="size-3.5" />
          </Toast.Close>
        </Toast.Content>
      </Toast.Root>
    )
  })
}

export function Toaster({ children }: { children?: React.ReactNode }) {
  return (
    <Toast.Provider toastManager={manager} limit={4}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[calc(100vw-2rem)] flex-col-reverse gap-2 outline-none sm:w-80">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

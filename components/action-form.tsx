"use client"

import { startTransition, useActionState, useEffect, useRef } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { ActionState } from "@/lib/forms"
import { cn } from "@/lib/utils"

/** A form bound to a server action, with pending, error and success states. */
export function ActionForm({
  action,
  submitLabel,
  variant,
  resetOnSuccess,
  className,
  children,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  submitLabel: string
  variant?: React.ComponentProps<typeof Button>["variant"]
  resetOnSuccess?: boolean
  className?: string
  children?: React.ReactNode
}) {
  const [state, formAction, pending] = useActionState(action, {})
  const ref = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (resetOnSuccess && state.message) ref.current?.reset()
  }, [state, resetOnSuccess])

  return (
    <form
      ref={ref}
      action={formAction}
      // Submitting this way keeps the typed values if the action fails.
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        startTransition(() => formAction(formData))
      }}
      className={cn("flex flex-col gap-4", className)}
    >
      {children}
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.message && (
        <p role="status" className="text-xs text-muted-foreground">
          {state.message}
        </p>
      )}
      <Button type="submit" variant={variant} disabled={pending}>
        {pending ? "Please wait…" : submitLabel}
      </Button>
    </form>
  )
}

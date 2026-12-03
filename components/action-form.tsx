"use client"

import { Loader2Icon, TriangleAlertIcon } from "lucide-react"
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react"

import { useFormDialog } from "@/components/form-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DialogClose } from "@/components/ui/dialog"
import { toast } from "@/components/ui/toaster"
import type { ActionState } from "@/lib/forms"
import { cn } from "@/lib/utils"

export type Confirm = {
  title: string
  description?: string
  /** The confirming button. Defaults to the submit label. */
  confirmLabel?: string
  /** The button that changes nothing. Defaults to Cancel. */
  cancelLabel?: string
}

/**
 * A form bound to a server action, with pending, error and success states.
 * Success shows a toast and closes the dialog the form is in, if any.
 */
export function ActionForm({
  action,
  submitLabel,
  variant,
  size,
  resetOnSuccess,
  successMessage,
  confirm,
  className,
  children,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>
  submitLabel: string
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  resetOnSuccess?: boolean
  /** Shown when the action succeeds, instead of the action's own message. */
  successMessage?: string
  /** Asks before running, for destructive or hard-to-undo actions. */
  confirm?: Confirm
  className?: string
  children?: React.ReactNode
}) {
  const [state, formAction, pending] = useActionState(action, {})
  const ref = useRef<HTMLFormElement>(null)
  const initial = useRef(state)
  const dialog = useFormDialog()
  const [asking, setAsking] = useState<FormData | null>(null)
  // A form that is only a button shows its problems as a toast.
  const buttonOnly = !children

  useEffect(() => {
    if (state === initial.current) return
    if (state.error) {
      if (buttonOnly) toast.error(state.error)
      return
    }
    const message = successMessage || state.message
    if (message) toast.success(message)
    if (resetOnSuccess) ref.current?.reset()
    dialog?.close()
    // Only a new result from the action should run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const run = (formData: FormData) =>
    startTransition(() => formAction(formData))

  const submit = (
    <Button
      type="submit"
      variant={variant}
      size={size}
      disabled={pending}
      aria-busy={pending}
    >
      {pending && <Loader2Icon aria-hidden className="animate-spin" />}
      {pending ? "Please wait…" : submitLabel}
    </Button>
  )

  return (
    <form
      ref={ref}
      action={formAction}
      // Submitting this way keeps the typed values if the action fails.
      onSubmit={(event) => {
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        if (confirm) setAsking(formData)
        else run(formData)
      }}
      className={cn("flex flex-col gap-4", className)}
    >
      {children}
      {state.error && !buttonOnly && (
        <Alert variant="destructive" aria-live="assertive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {dialog ? (
        <div className="-mx-4 -mb-4 flex flex-col-reverse gap-2 border-t bg-muted/40 p-4 sm:flex-row sm:justify-end">
          <DialogClose render={<Button type="button" variant="outline" />}>
            Cancel
          </DialogClose>
          {submit}
        </div>
      ) : (
        <div className="flex">{submit}</div>
      )}

      {confirm && (
        <AlertDialog
          open={asking !== null}
          onOpenChange={(open) => {
            if (!open) setAsking(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia
                className={cn(
                  variant === "destructive" &&
                    "bg-destructive/10 text-destructive"
                )}
              >
                <TriangleAlertIcon aria-hidden />
              </AlertDialogMedia>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              {confirm.description && (
                <AlertDialogDescription>
                  {confirm.description}
                </AlertDialogDescription>
              )}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {confirm.cancelLabel ?? "Cancel"}
              </AlertDialogCancel>
              <AlertDialogAction
                variant={variant === "destructive" ? "destructive" : "default"}
                onClick={() => {
                  if (asking) run(asking)
                  setAsking(null)
                }}
              >
                {confirm.confirmLabel ?? submitLabel}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </form>
  )
}

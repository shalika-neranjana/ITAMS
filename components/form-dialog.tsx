"use client"

import { createContext, useContext, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/** Lets a form inside a dialog close it once it has saved. */
const FormDialogContext = createContext<{ close: () => void } | null>(null)

export function useFormDialog() {
  return useContext(FormDialogContext)
}

type TriggerProps = {
  /** The button that opens it. */
  label: React.ReactNode
  variant?: React.ComponentProps<typeof Button>["variant"]
  size?: React.ComponentProps<typeof Button>["size"]
  icon?: React.ReactNode
  triggerClassName?: string
  /** Read by screen readers instead of the label, such as for icon buttons. */
  triggerAriaLabel?: string
}

type Props = TriggerProps & {
  title: string
  description?: React.ReactNode
  children: React.ReactNode
  className?: string
  /** Opens at once, such as when linked to from elsewhere. */
  defaultOpen?: boolean
}

function Trigger({
  label,
  icon,
  triggerAriaLabel,
}: Omit<TriggerProps, "variant" | "size" | "triggerClassName">) {
  return (
    <>
      {icon}
      {label}
      {triggerAriaLabel && <span className="sr-only">{triggerAriaLabel}</span>}
    </>
  )
}

/** A focused form or detail in a modal dialog, opened from a button. */
export function FormDialog({
  title,
  description,
  children,
  className,
  variant = "default",
  size,
  triggerClassName,
  defaultOpen = false,
  ...trigger
}: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            className={triggerClassName}
          />
        }
      >
        <Trigger {...trigger} />
      </DialogTrigger>
      <DialogContent
        className={cn(
          "max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md",
          className
        )}
      >
        <DialogHeader className="pr-8">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <FormDialogContext value={{ close: () => setOpen(false) }}>
          {children}
        </FormDialogContext>
      </DialogContent>
    </Dialog>
  )
}

/** A larger form or secondary workflow in a panel from the side. */
export function FormSheet({
  title,
  description,
  children,
  className,
  variant = "default",
  size,
  triggerClassName,
  defaultOpen = false,
  ...trigger
}: Props) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            className={triggerClassName}
          />
        }
      >
        <Trigger {...trigger} />
      </SheetTrigger>
      <SheetContent
        className={cn("w-full overflow-y-auto sm:max-w-xl!", className)}
      >
        <SheetHeader className="border-b pr-12">
          <SheetTitle>{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <div className="p-4">
          <FormDialogContext value={{ close: () => setOpen(false) }}>
            {children}
          </FormDialogContext>
        </div>
      </SheetContent>
    </Sheet>
  )
}

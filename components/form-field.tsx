import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type FieldProps = {
  label: string
  name: string
  className?: string
  /** A short explanation under the field. */
  hint?: React.ReactNode
}

function FieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string
  label: string
  required?: boolean
}) {
  return (
    <Label htmlFor={htmlFor}>
      {label}
      {required && (
        <span aria-hidden className="text-destructive">
          *
        </span>
      )}
    </Label>
  )
}

function Hint({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null
  return (
    <p id={id} className="text-xs text-muted-foreground">
      {children}
    </p>
  )
}

export function TextField({
  label,
  name,
  className,
  hint,
  ...props
}: FieldProps & React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel
        htmlFor={props.id ?? name}
        label={label}
        required={props.required}
      />
      <Input
        id={name}
        name={name}
        aria-describedby={hint ? `${props.id ?? name}-hint` : undefined}
        {...props}
      />
      <Hint id={`${props.id ?? name}-hint`}>{hint}</Hint>
    </div>
  )
}

export function TextAreaField({
  label,
  name,
  className,
  hint,
  ...props
}: FieldProps & React.ComponentProps<typeof Textarea>) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel
        htmlFor={props.id ?? name}
        label={label}
        required={props.required}
      />
      <Textarea
        id={name}
        name={name}
        aria-describedby={hint ? `${props.id ?? name}-hint` : undefined}
        {...props}
      />
      <Hint id={`${props.id ?? name}-hint`}>{hint}</Hint>
    </div>
  )
}

export function CheckboxField({
  label,
  name,
  className,
  ...props
}: Omit<FieldProps, "hint"> & React.ComponentProps<"input">) {
  return (
    <label className={cn("flex items-center gap-2 text-xs", className)}>
      <input
        type="checkbox"
        name={name}
        className="size-4 accent-primary"
        {...props}
      />
      {label}
    </label>
  )
}

export function SelectField({
  label,
  name,
  options = [],
  groups,
  placeholder,
  className,
  hint,
  ...props
}: FieldProps &
  Omit<React.ComponentProps<typeof NativeSelect>, "size"> & {
    options?: Record<string, string> | [value: string, label: string][]
    groups?: { label: string; options: [value: string, label: string][] }[]
    /** Label of the empty first option. */
    placeholder?: string
  }) {
  const entries = Array.isArray(options) ? options : Object.entries(options)
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <FieldLabel
        htmlFor={props.id ?? name}
        label={label}
        required={props.required}
      />
      <NativeSelect
        id={name}
        name={name}
        className="w-full"
        aria-describedby={hint ? `${props.id ?? name}-hint` : undefined}
        {...props}
      >
        {placeholder !== undefined && (
          <NativeSelectOption value="">{placeholder}</NativeSelectOption>
        )}
        {entries.map(([value, text]) => (
          <NativeSelectOption key={value} value={value}>
            {text}
          </NativeSelectOption>
        ))}
        {groups?.map((group) => (
          <NativeSelectOptGroup key={group.label} label={group.label}>
            {group.options.map(([value, text]) => (
              <NativeSelectOption key={value} value={value}>
                {text}
              </NativeSelectOption>
            ))}
          </NativeSelectOptGroup>
        ))}
      </NativeSelect>
      <Hint id={`${props.id ?? name}-hint`}>{hint}</Hint>
    </div>
  )
}

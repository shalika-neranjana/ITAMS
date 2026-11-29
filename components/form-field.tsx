import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type FieldProps = { label: string; name: string; className?: string }

export function TextField({
  label,
  name,
  className,
  ...props
}: FieldProps & React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <Input id={name} name={name} {...props} />
    </div>
  )
}

export function TextAreaField({
  label,
  name,
  className,
  ...props
}: FieldProps & React.ComponentProps<typeof Textarea>) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <Textarea id={name} name={name} {...props} />
    </div>
  )
}

export function CheckboxField({
  label,
  name,
  ...props
}: FieldProps & React.ComponentProps<"input">) {
  return (
    <label className="flex items-center gap-2 text-xs">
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
      <Label htmlFor={props.id ?? name}>{label}</Label>
      <NativeSelect id={name} name={name} className="w-full" {...props}>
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
    </div>
  )
}

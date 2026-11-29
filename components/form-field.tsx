import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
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
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} {...props} />
    </div>
  )
}

export function SelectField({
  label,
  name,
  options,
  placeholder,
  className,
  ...props
}: FieldProps &
  Omit<React.ComponentProps<typeof NativeSelect>, "size"> & {
    options: Record<string, string> | [value: string, label: string][]
    /** Label of the empty first option. */
    placeholder?: string
  }) {
  const entries = Array.isArray(options) ? options : Object.entries(options)
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={name}>{label}</Label>
      <NativeSelect id={name} name={name} className="w-full" {...props}>
        {placeholder !== undefined && (
          <NativeSelectOption value="">{placeholder}</NativeSelectOption>
        )}
        {entries.map(([value, text]) => (
          <NativeSelectOption key={value} value={value}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

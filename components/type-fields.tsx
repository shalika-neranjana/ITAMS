"use client"

import { useState } from "react"

import { SelectField, TextField } from "@/components/form-field"
import {
  readSpecs,
  typeGroups,
  TYPES,
  type RecordKind,
  type TypeKey,
} from "@/lib/catalog"

/** The type selector, followed by the fields that the chosen type records. */
export function TypeFields({
  kind,
  type: initialType,
  specs,
  disabled = [],
}: {
  kind: RecordKind
  type?: TypeKey
  specs?: string | null
  /** Types switched off for new records. */
  disabled?: string[]
}) {
  const [type, setType] = useState<string>(initialType ?? "")
  const fields = Object.hasOwn(TYPES, type)
    ? Object.entries(TYPES[type as TypeKey].fields ?? {})
    : []
  const saved = type === initialType ? readSpecs(specs) : {}

  return (
    <>
      <SelectField
        label="Type"
        name="type"
        // An existing record keeps its type even if switched off.
        groups={typeGroups(
          kind,
          disabled.filter((key) => key !== initialType)
        )}
        placeholder="Choose a type"
        value={type}
        onChange={(event) => setType(event.target.value)}
        className="sm:col-span-2"
        required
      />
      {fields.map(([key, field]) => {
        const props = {
          // A new type gets new inputs, even where field names repeat.
          key: `${type}.${key}`,
          label: field.label,
          name: `spec_${key}`,
          defaultValue: saved[key] ?? "",
        }
        return field.options ? (
          <SelectField
            {...props}
            key={props.key}
            options={field.options.map((o): [string, string] => [o, o])}
            placeholder="Not recorded"
          />
        ) : (
          <TextField
            {...props}
            key={props.key}
            type={
              field.input === "number" || field.input === "date"
                ? field.input
                : "text"
            }
            min={field.input === "number" ? 1 : undefined}
            placeholder={
              field.input === "mac" ? "00:1A:2B:3C:4D:5E" : undefined
            }
            maxLength={200}
          />
        )
      })}
    </>
  )
}

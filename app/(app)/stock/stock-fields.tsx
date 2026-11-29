import { SelectField, TextAreaField, TextField } from "@/components/form-field"
import { TypeFields } from "@/components/type-fields"
import type { StockItem } from "@/lib/appwrite/db"
import { getBrands, getDisabledTypes, getLocations } from "@/lib/lookups"

export async function StockFields({ item }: { item?: StockItem }) {
  const [locations, brands, disabled] = await Promise.all([
    getLocations(),
    getBrands(),
    getDisabledTypes(),
  ])
  const options =
    item?.brand && !brands.includes(item.brand)
      ? [item.brand, ...brands]
      : brands

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TypeFields
        kind="quantity"
        type={item?.type}
        specs={item?.specs}
        disabled={disabled}
      />
      <SelectField
        label="Brand"
        name="brand"
        options={options.map((name): [string, string] => [name, name])}
        placeholder="Not recorded"
        defaultValue={item?.brand ?? ""}
      />
      <TextField
        label="Model or description"
        name="model"
        maxLength={128}
        defaultValue={item?.model ?? ""}
      />
      <SelectField
        label="Location"
        name="locationId"
        options={locations}
        placeholder="Choose a division"
        defaultValue={item?.locationId ?? ""}
        required
      />
      {!item && (
        <TextField
          label="Opening quantity"
          name="quantity"
          type="number"
          min={0}
          step={1}
          required
        />
      )}
      <TextAreaField
        label="Remarks"
        name="remarks"
        maxLength={2000}
        defaultValue={item?.remarks ?? ""}
        className="sm:col-span-2"
      />
    </div>
  )
}

import { SelectField, TextField } from "@/components/form-field"
import type { Asset } from "@/lib/appwrite/db"
import { ASSET_TYPES, LOCATIONS } from "@/lib/itams"

export function AssetFields({ asset }: { asset?: Asset }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField
        label="Asset tag"
        name="assetTag"
        maxLength={64}
        defaultValue={asset?.assetTag}
        required
      />
      <SelectField
        label="Type"
        name="type"
        options={ASSET_TYPES}
        placeholder="Choose a type"
        defaultValue={asset?.type ?? ""}
        required
      />
      <TextField
        label="Brand"
        name="brand"
        maxLength={64}
        defaultValue={asset?.brand}
        required
      />
      <TextField
        label="Model"
        name="model"
        maxLength={128}
        defaultValue={asset?.model}
        required
      />
      <TextField
        label="Serial number"
        name="serialNo"
        maxLength={128}
        defaultValue={asset?.serialNo}
        required
      />
      <SelectField
        label="Location"
        name="locationId"
        options={LOCATIONS}
        placeholder="Choose a division"
        defaultValue={asset?.locationId ?? ""}
        required
      />
      {asset?.status !== "assigned" && (
        <SelectField
          label="Status"
          name="status"
          options={{
            in_store: "In Store",
            under_repair: "Under Repair",
            disposed: "Disposed",
          }}
          defaultValue={asset?.status ?? "in_store"}
        />
      )}
      <TextField
        label="Purchase date"
        name="purchaseDate"
        type="date"
        defaultValue={asset?.purchaseDate?.slice(0, 10)}
      />
      <TextField
        label="Warranty end"
        name="warrantyEnd"
        type="date"
        defaultValue={asset?.warrantyEnd?.slice(0, 10)}
      />
    </div>
  )
}

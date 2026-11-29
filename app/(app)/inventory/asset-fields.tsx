import { SelectField, TextAreaField, TextField } from "@/components/form-field"
import { TypeFields } from "@/components/type-fields"
import type { Asset } from "@/lib/appwrite/db"
import {
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  editableStatuses,
  type AssetStatus,
} from "@/lib/itams"
import {
  getBrands,
  getDisabledTypes,
  getLocations,
  getSuppliers,
} from "@/lib/lookups"

/** The list's names as options, keeping a saved value that has left the list. */
const withSaved = (list: string[], saved?: string | null) =>
  (saved && !list.includes(saved) ? [saved, ...list] : list).map(
    (name): [string, string] => [name, name]
  )

export async function AssetFields({ asset }: { asset?: Asset }) {
  // A device reserved for a request stays reserved until it is issued.
  const statuses: AssetStatus[] = asset?.requestId
    ? ["reserved"]
    : editableStatuses(Boolean(asset?.assignedUserId))
  const [locations, brands, suppliers, disabled] = await Promise.all([
    getLocations(),
    getBrands(),
    getSuppliers(),
    getDisabledTypes(),
  ])

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TypeFields
        kind="individual"
        type={asset?.type}
        specs={asset?.specs}
        disabled={disabled}
      />
      <TextField
        label="Asset tag"
        name="assetTag"
        maxLength={64}
        defaultValue={asset?.assetTag}
        required
      />
      <TextField
        label="Serial number (if available)"
        name="serialNo"
        maxLength={128}
        defaultValue={asset?.serialNo ?? ""}
      />
      <SelectField
        label="Brand"
        name="brand"
        options={withSaved(brands, asset?.brand)}
        placeholder={
          brands.length
            ? "Choose a brand"
            : "Ask an administrator to add brands"
        }
        defaultValue={asset?.brand ?? ""}
        required
      />
      <TextField
        label="Model"
        name="model"
        maxLength={128}
        defaultValue={asset?.model}
        required
      />
      <SelectField
        label="Location"
        name="locationId"
        options={locations}
        placeholder="Choose a division"
        defaultValue={asset?.locationId ?? ""}
        required
      />
      <SelectField
        label="Condition"
        name="condition"
        options={ASSET_CONDITIONS}
        placeholder="Choose a condition"
        defaultValue={asset?.condition ?? ""}
        required
      />
      <SelectField
        label="Status"
        name="status"
        options={statuses.map((s): [string, string] => [s, ASSET_STATUSES[s]])}
        defaultValue={asset?.status ?? "available"}
      />
      <SelectField
        label="Supplier"
        name="supplier"
        options={withSaved(suppliers, asset?.supplier)}
        placeholder="Not recorded"
        defaultValue={asset?.supplier ?? ""}
      />
      <TextField
        label="Purchase date"
        name="purchaseDate"
        type="date"
        defaultValue={asset?.purchaseDate?.slice(0, 10)}
      />
      <TextField
        label="Purchase price (LKR)"
        name="purchasePrice"
        type="number"
        min={0}
        step="0.01"
        defaultValue={asset?.purchasePrice ?? ""}
      />
      <TextField
        label="Warranty expiry"
        name="warrantyEnd"
        type="date"
        defaultValue={asset?.warrantyEnd?.slice(0, 10)}
      />
      <TextAreaField
        label="Remarks"
        name="remarks"
        maxLength={2000}
        defaultValue={asset?.remarks ?? ""}
        className="sm:col-span-2"
      />
    </div>
  )
}

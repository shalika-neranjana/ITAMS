import { PlugIcon, UnplugIcon } from "lucide-react"
import Link from "next/link"
import { Query } from "node-appwrite"

import {
  connectAsset,
  disconnectAsset,
} from "@/app/(app)/inventory/link-actions"
import { ActionForm } from "@/components/action-form"
import { DataTable, Section } from "@/components/data-display"
import { FormDialog } from "@/components/form-dialog"
import { CheckboxField, SelectField } from "@/components/form-field"
import {
  listAllRows,
  listRows,
  type Asset,
  type AssetLink,
} from "@/lib/appwrite/db"
import { TYPES } from "@/lib/catalog"
import { formatDate } from "@/lib/format"
import { isOutOfService, TABLES } from "@/lib/itams"

/** The workstation around an asset: what it plugs into and what plugs into it. */
export async function Connections({
  asset,
  editable,
}: {
  asset: Asset
  editable: boolean
}) {
  const where = (column: "assetId" | "hostId") =>
    listRows<AssetLink>(TABLES.assetLinks, [
      Query.equal(column, asset.$id),
      Query.orderDesc("linkedAt"),
      Query.limit(100),
    ])
  const [asItem, asHost, openAll, assets] = await Promise.all([
    where("assetId"),
    where("hostId"),
    listAllRows<AssetLink>(TABLES.assetLinks, [Query.isNull("unlinkedAt")]),
    listAllRows<Asset>(TABLES.assets, [Query.orderAsc("assetTag")]),
  ])
  const byId = new Map(assets.map((a) => [a.$id, a]))
  const connected = new Set(openAll.map((link) => link.assetId))

  const name = (id: string) => {
    const other = byId.get(id)
    return other ? (
      <Link href={`/inventory/${id}`} className="text-link hover:underline">
        {other.assetTag} ({TYPES[other.type].label})
      </Link>
    ) : (
      "Unknown asset"
    )
  }

  const current = [
    ...asItem.rows.map((link) => ({ link, other: link.hostId, up: true })),
    ...asHost.rows.map((link) => ({ link, other: link.assetId, up: false })),
  ]
  const open = current.filter(({ link }) => !link.unlinkedAt)
  const past = current.filter(({ link }) => link.unlinkedAt)

  const candidates = assets.filter(
    (a) =>
      a.$id !== asset.$id &&
      !connected.has(a.$id) &&
      !isOutOfService(a.status) &&
      !a.archivedAt
  )

  const canConnect = editable && !isOutOfService(asset.status)

  return (
    <Section
      title="Connected equipment"
      description="What it plugs into and what plugs into it"
      actions={
        canConnect && (
          <FormDialog
            label="Connect"
            icon={<PlugIcon aria-hidden />}
            variant="outline"
            size="sm"
            title={`Connect equipment to ${asset.assetTag}`}
            description="Only equipment in service and not already connected is listed."
          >
            <ActionForm
              action={connectAsset.bind(null, asset.$id)}
              submitLabel="Connect"
              successMessage="Equipment connected."
              resetOnSuccess
            >
              <SelectField
                label="Equipment"
                name="assetId"
                options={candidates.map((a): [string, string] => [
                  a.$id,
                  `${a.assetTag}: ${TYPES[a.type].label}, ${a.brand} ${a.model}`,
                ])}
                placeholder="Choose equipment"
                required
              />
            </ActionForm>
          </FormDialog>
        )
      }
    >
      {open.length === 0 && (
        <p className="text-muted-foreground">Nothing is connected.</p>
      )}
      <ul className="flex flex-col divide-y">
        {open.map(({ link, other, up }) => (
          <li
            key={link.$id}
            className="flex flex-wrap items-center justify-between gap-3 py-2"
          >
            <span>
              {up ? "Connected to " : "Has "}
              {name(other)}
              <span className="text-muted-foreground">
                {" "}
                since {formatDate(link.linkedAt)}
              </span>
            </span>
            {editable && (
              <FormDialog
                label="Disconnect"
                icon={<UnplugIcon aria-hidden />}
                variant="ghost"
                size="sm"
                title="Disconnect this equipment?"
                description="The connection is kept in the history."
              >
                <ActionForm
                  action={disconnectAsset.bind(null, link.$id)}
                  submitLabel="Disconnect"
                  successMessage="Equipment disconnected."
                  variant="destructive"
                >
                  <CheckboxField
                    label="Return the item to the store if it has the same user"
                    name="returnToStore"
                    id={`return-${link.$id}`}
                    defaultChecked
                  />
                </ActionForm>
              </FormDialog>
            )}
          </li>
        ))}
      </ul>

      {past.length > 0 && (
        <>
          <h3 className="text-xs font-semibold">Previous connections</h3>
          <DataTable
            columns={["Relationship", "Equipment", "From", "Until"]}
            empty=""
            rows={past.map(({ link, other, up }) => ({
              key: link.$id,
              cells: [
                up ? "Was connected to" : "Had",
                name(other),
                formatDate(link.linkedAt),
                formatDate(link.unlinkedAt),
              ],
            }))}
          />
        </>
      )}
    </Section>
  )
}

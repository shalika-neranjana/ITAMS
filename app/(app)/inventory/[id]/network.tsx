import Link from "next/link"
import { Query } from "node-appwrite"

import { assignAddress, releaseIp } from "@/app/(app)/ip-tracker/actions"
import { ActionForm } from "@/components/action-form"
import { Section } from "@/components/data-display"
import { TextField } from "@/components/form-field"
import { listAllRows, type Asset, type IpAddress } from "@/lib/appwrite/db"
import { readSpecs } from "@/lib/catalog"
import { isOutOfService, TABLES } from "@/lib/itams"

/** A device's IP addresses, with a searchable list of the free ones. */
export async function Network({
  asset,
  addresses,
}: {
  asset: Asset
  addresses: IpAddress[]
}) {
  const usable = !asset.archivedAt && !isOutOfService(asset.status)
  const free = usable
    ? await listAllRows<IpAddress>(TABLES.ipAddresses, [
        Query.equal("status", "free"),
        Query.orderAsc("ip"),
      ])
    : []
  const hostname = readSpecs(asset.specs).hostname

  return (
    <Section title="Network" description={hostname && `Hostname: ${hostname}`}>
      {addresses.length === 0 && (
        <p className="text-muted-foreground">No IP address assigned.</p>
      )}
      <ul className="flex flex-col divide-y">
        {addresses.map((ip) => (
          <li
            key={ip.$id}
            className="flex flex-wrap items-center justify-between gap-3 py-2"
          >
            <Link
              href={`/ip-tracker/${ip.$id}`}
              className="font-mono text-link underline"
            >
              {ip.ip}
            </Link>
            <ActionForm
              action={releaseIp.bind(null, ip.$id)}
              submitLabel="Release"
              successMessage={`${ip.ip} released.`}
              variant="outline"
              size="sm"
              confirm={{
                title: `Release ${ip.ip}?`,
                description: "The address becomes free for other devices.",
              }}
            />
          </li>
        ))}
      </ul>
      {usable && (
        <ActionForm
          action={assignAddress.bind(null, asset.$id)}
          submitLabel="Assign address"
          successMessage="Address assigned."
          resetOnSuccess
          className="max-w-sm"
        >
          <TextField
            label={`Search the ${free.length} free addresses`}
            name="address"
            list="free-addresses"
            placeholder="Start typing an address"
            autoComplete="off"
            required
          />
          <datalist id="free-addresses">
            {free.map((ip) => (
              <option key={ip.$id} value={ip.ip}>
                Gateway {ip.gateway}
              </option>
            ))}
          </datalist>
        </ActionForm>
      )}
    </Section>
  )
}

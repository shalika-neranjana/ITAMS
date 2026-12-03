import { NetworkIcon, PlusIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { addIp } from "@/app/(app)/ip-tracker/actions"
import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-display"
import { FormDialog } from "@/components/form-dialog"
import { SelectField, TextField } from "@/components/form-field"
import {
  EmptyState,
  IpStatusBadge,
  LinkTabs,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { buttonVariants } from "@/components/ui/button"
import {
  listRows,
  type Asset,
  type IpAddress,
  type Profile,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import { IP_STATUSES, TABLES, type IpStatus } from "@/lib/itams"

export const metadata: Metadata = { title: "IP Tracker" }

/** The rows with these IDs, keyed by ID. */
async function byId<Row extends Asset | Profile>(
  table: typeof TABLES.assets | typeof TABLES.profiles,
  ids: (string | null)[]
) {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (wanted.length === 0) return new Map<string, Row>()
  const { rows } = await listRows<Row>(table, [
    Query.equal("$id", wanted),
    Query.limit(wanted.length),
  ])
  return new Map(rows.map((row) => [row.$id, row]))
}

export default async function IpTrackerPage({
  searchParams,
}: PageProps<"/ip-tracker">) {
  await requirePermission("ip:manage")
  const search = await searchParams
  const page = pageNumber(search.page)
  const status =
    typeof search.status === "string" &&
    Object.hasOwn(IP_STATUSES, search.status)
      ? (search.status as IpStatus)
      : undefined

  const statuses = Object.keys(IP_STATUSES) as IpStatus[]
  const [{ rows, total }, ...counts] = await Promise.all([
    listRows<IpAddress>(TABLES.ipAddresses, [
      ...(status ? [Query.equal("status", status)] : []),
      Query.orderAsc("ip"),
      Query.limit(PAGE_SIZE),
      Query.offset((page - 1) * PAGE_SIZE),
    ]),
    ...statuses.map((value) =>
      listRows<IpAddress>(TABLES.ipAddresses, [
        Query.equal("status", value),
        Query.limit(1),
      ])
    ),
  ])
  const assets = await byId<Asset>(
    TABLES.assets,
    rows.map((r) => r.assetId)
  )
  const users = await byId<Profile>(
    TABLES.profiles,
    [...assets.values()].map((a) => a.assignedUserId)
  )

  const all = counts.reduce((sum, c) => sum + c.total, 0)

  return (
    <>
      <PageHeader
        title="IP Management"
        description="Static IP address register"
      >
        <FormDialog
          key={String(search.add === "1")}
          label="Add address"
          icon={<PlusIcon aria-hidden />}
          title="Add an IP address"
          defaultOpen={search.add === "1"}
        >
          <ActionForm action={addIp} submitLabel="Add address" resetOnSuccess>
            <TextField
              label="IP address"
              name="ip"
              placeholder="192.168.1.10"
              inputMode="decimal"
              required
              autoFocus
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Subnet mask"
                name="subnet"
                placeholder="255.255.255.0"
                inputMode="decimal"
                required
              />
              <TextField
                label="Gateway"
                name="gateway"
                placeholder="192.168.1.1"
                inputMode="decimal"
                required
              />
            </div>
            <SelectField
              label="Status"
              name="status"
              options={{ free: "Free", reserved: "Reserved" }}
            />
          </ActionForm>
        </FormDialog>
      </PageHeader>

      <LinkTabs
        label="Address status"
        active={status ?? "all"}
        tabs={[
          { key: "all", href: "/ip-tracker", label: "All", count: all },
          ...statuses.map((value, index) => ({
            key: value,
            href: `/ip-tracker?status=${value}`,
            label: IP_STATUSES[value],
            count: counts[index].total,
          })),
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={NetworkIcon}
          title={
            status
              ? `No ${IP_STATUSES[status].toLowerCase()} addresses`
              : "No addresses yet"
          }
          description={
            status
              ? "Try another status."
              : "Add the static addresses you manage to track who uses them."
          }
        />
      ) : (
        <DataTable
          columns={[
            "IP address",
            { label: "Subnet mask", className: "hidden md:table-cell" },
            { label: "Gateway", className: "hidden md:table-cell" },
            "Status",
            { label: "Device", className: "hidden sm:table-cell" },
            { label: "User", className: "hidden lg:table-cell" },
            { label: "Actions", srOnly: true, className: "text-right" },
          ]}
          empty="No addresses found."
          rows={rows.map((row) => {
            const asset = row.assetId ? assets.get(row.assetId) : undefined
            const holder = asset?.assignedUserId
              ? users.get(asset.assignedUserId)
              : undefined
            return {
              key: row.$id,
              cells: [
                <Link
                  key="ip"
                  href={`/ip-tracker/${row.$id}`}
                  className="font-mono font-medium text-link hover:underline"
                >
                  {row.ip}
                </Link>,
                <span key="subnet" className="font-mono">
                  {row.subnet}
                </span>,
                <span key="gateway" className="font-mono">
                  {row.gateway}
                </span>,
                <IpStatusBadge key="status" status={row.status} />,
                asset ? (
                  <Link
                    key="device"
                    href={`/inventory/${asset.$id}`}
                    className="hover:underline"
                  >
                    {asset.assetTag}{" "}
                    <span className="text-muted-foreground">
                      ({asset.brand} {asset.model})
                    </span>
                  </Link>
                ) : (
                  "—"
                ),
                holder?.name ?? "—",
                <Link
                  key="manage"
                  href={`/ip-tracker/${row.$id}`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  Manage<span className="sr-only"> {row.ip}</span>
                </Link>,
              ],
            }
          })}
        />
      )}
      <Pagination
        path="/ip-tracker"
        params={status ? { status } : {}}
        page={page}
        total={total}
      />
    </>
  )
}

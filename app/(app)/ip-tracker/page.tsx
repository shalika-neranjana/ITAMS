import {
  ListPlusIcon,
  NetworkIcon,
  PlusIcon,
  TriangleAlertIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { addIp, addIpRange } from "@/app/(app)/ip-tracker/actions"
import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-display"
import { FormDialog } from "@/components/form-dialog"
import { SelectField, TextField } from "@/components/form-field"
import { FilterBar } from "@/components/list-controls"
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
  listAllRows,
  listRows,
  type Asset,
  type IpAddress,
  type Profile,
} from "@/lib/appwrite/db"
import { requirePermission } from "@/lib/auth/user"
import {
  BRANCH_NETWORKS,
  BRANCH_RANGES,
  branchOf,
  compareIp,
  IP_STATUSES,
  TABLES,
  type IpStatus,
} from "@/lib/itams"
import { getBranchNames } from "@/lib/lookups"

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

  const branch =
    typeof search.branch === "string" &&
    (search.branch === "other" ||
      BRANCH_RANGES.some((r) => r.locationId === search.branch))
      ? search.branch
      : undefined

  // A few hundred rows at most, so filter and sort here: Appwrite sorts
  // addresses as text, which puts .100 before .2.
  const [everything, names] = await Promise.all([
    listAllRows<IpAddress>(TABLES.ipAddresses),
    getBranchNames(),
  ])
  const inBranch = everything
    .filter((row) =>
      branch === undefined ? true : (branchOf(row.ip) ?? "other") === branch
    )
    .sort((a, b) => compareIp(a.ip, b.ip))
  const statuses = Object.keys(IP_STATUSES) as IpStatus[]
  const counts = statuses.map(
    (value) => inBranch.filter((row) => row.status === value).length
  )
  const matching = status
    ? inBranch.filter((row) => row.status === status)
    : inBranch
  const total = matching.length
  const rows = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const assets = await byId<Asset>(
    TABLES.assets,
    rows.map((r) => r.assetId)
  )
  const users = await byId<Profile>(
    TABLES.profiles,
    [...assets.values()].map((a) => a.assignedUserId)
  )

  const all = inBranch.length
  const branchParam: Record<string, string> = branch ? { branch } : {}
  const tabHref = (value?: string) => {
    const qs = new URLSearchParams({
      ...branchParam,
      ...(value ? { status: value } : {}),
    }).toString()
    return qs ? `/ip-tracker?${qs}` : "/ip-tracker"
  }
  const branchOptions: [string, string][] = [
    ...BRANCH_RANGES.map(({ first, last, locationId }): [string, string] => [
      locationId,
      `${names[locationId] ?? locationId} (.${first}–.${last})`,
    ]),
    ["other", "Outside the address plan"],
  ]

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
        <FormDialog
          label="Add range"
          icon={<ListPlusIcon aria-hidden />}
          title="Add a range of addresses"
          variant="outline"
        >
          <ActionForm
            action={addIpRange}
            submitLabel="Add addresses"
            resetOnSuccess
          >
            <p className="text-muted-foreground">
              Adds every address from the first to the last that isn&apos;t
              listed yet. The gateway is added as Reserved.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="First address"
                name="first"
                placeholder={`${BRANCH_NETWORKS[0]}.1`}
                inputMode="decimal"
                required
                autoFocus
              />
              <TextField
                label="Last address"
                name="last"
                placeholder={`${BRANCH_NETWORKS[0]}.254`}
                inputMode="decimal"
                required
              />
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
                placeholder={`${BRANCH_NETWORKS[0]}.1`}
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

      <FilterBar key={branch ?? ""} keep={status ? { status } : {}}>
        <SelectField
          label="Branch"
          name="branch"
          className="w-full sm:w-64 [&_label]:sr-only"
          options={branchOptions}
          placeholder="All branches"
          defaultValue={branch ?? ""}
        />
      </FilterBar>

      <LinkTabs
        label="Address status"
        active={status ?? "all"}
        tabs={[
          { key: "all", href: tabHref(), label: "All", count: all },
          ...statuses.map((value, index) => ({
            key: value,
            href: tabHref(value),
            label: IP_STATUSES[value],
            count: counts[index],
          })),
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={NetworkIcon}
          title={
            status || branch
              ? [
                  "No",
                  status && IP_STATUSES[status].toLowerCase(),
                  "addresses",
                  branch && "in this branch",
                ]
                  .filter(Boolean)
                  .join(" ")
              : "No addresses yet"
          }
          description={
            status || branch
              ? "Try another status or branch."
              : "Add the static addresses you manage to track who uses them."
          }
        />
      ) : (
        <DataTable
          columns={[
            "IP address",
            "Branch",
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
            const planned = branchOf(row.ip)
            const elsewhere =
              planned && asset?.locationId && asset.locationId !== planned
                ? (names[asset.locationId] ?? "another location")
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
                <span key="branch" className="whitespace-nowrap">
                  {planned ? (names[planned] ?? planned) : "—"}
                  {elsewhere && (
                    <span className="flex items-center gap-1 text-xs text-destructive">
                      <TriangleAlertIcon className="size-3" aria-hidden />
                      Device is in {elsewhere}
                    </span>
                  )}
                </span>,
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
        params={{ ...branchParam, ...(status ? { status } : {}) }}
        page={page}
        total={total}
      />
    </>
  )
}

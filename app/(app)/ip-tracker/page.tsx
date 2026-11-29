import type { Metadata } from "next"
import Link from "next/link"
import { Query } from "node-appwrite"

import { addIp } from "@/app/(app)/ip-tracker/actions"
import { ActionForm } from "@/components/action-form"
import { SelectField, TextField } from "@/components/form-field"
import {
  IpStatusBadge,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pagination,
} from "@/components/page-parts"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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

  return (
    <>
      <PageHeader title="IP Tracker" description="Static IP address register" />

      <div className="grid grid-cols-3 gap-3">
        {statuses.map((value, index) => (
          <Link
            key={value}
            href={`/ip-tracker?status=${value}`}
            aria-current={status === value ? "true" : undefined}
            className="border p-3 hover:bg-muted aria-[current]:border-primary"
          >
            <p className="text-xs text-muted-foreground">
              {IP_STATUSES[value]}
            </p>
            <p className="text-2xl font-semibold">{counts[index].total}</p>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Add an address</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={addIp} submitLabel="Add address" resetOnSuccess>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <TextField
                label="IP address"
                name="ip"
                placeholder="192.168.1.10"
                required
              />
              <TextField
                label="Subnet mask"
                name="subnet"
                placeholder="255.255.255.0"
                required
              />
              <TextField
                label="Gateway"
                name="gateway"
                placeholder="192.168.1.1"
                required
              />
              <SelectField
                label="Status"
                name="status"
                options={{ free: "Free", reserved: "Reserved" }}
              />
            </div>
          </ActionForm>
        </CardContent>
      </Card>

      {status && (
        <Link
          href="/ip-tracker"
          className={buttonVariants({
            variant: "link",
            className: "w-fit px-0",
          })}
        >
          Show all addresses
        </Link>
      )}
      <div className="border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>IP address</TableHead>
              <TableHead>Subnet mask</TableHead>
              <TableHead>Gateway</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Device</TableHead>
              <TableHead>User</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const asset = row.assetId ? assets.get(row.assetId) : undefined
              const holder = asset?.assignedUserId
                ? users.get(asset.assignedUserId)
                : undefined
              return (
                <TableRow key={row.$id}>
                  <TableCell className="font-mono">{row.ip}</TableCell>
                  <TableCell className="font-mono">{row.subnet}</TableCell>
                  <TableCell className="font-mono">{row.gateway}</TableCell>
                  <TableCell>
                    <IpStatusBadge status={row.status} />
                  </TableCell>
                  <TableCell>
                    {asset
                      ? `${asset.assetTag} (${asset.brand} ${asset.model})`
                      : "—"}
                  </TableCell>
                  <TableCell>{holder?.name ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/ip-tracker/${row.$id}`}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      Manage<span className="sr-only"> {row.ip}</span>
                    </Link>
                  </TableCell>
                </TableRow>
              )
            })}
            {rows.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  No addresses found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        path="/ip-tracker"
        params={status ? { status } : {}}
        page={page}
        total={total}
      />
    </>
  )
}

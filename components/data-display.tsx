import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

export function Section({
  title,
  description,
  actions,
  className,
  id,
  children,
}: {
  title: string
  description?: React.ReactNode
  /** Buttons for the whole section, at its top right. */
  actions?: React.ReactNode
  className?: string
  id?: string
  children: React.ReactNode
}) {
  return (
    <Card id={id} className={cn("scroll-mt-20", className)}>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {actions && (
          <CardAction className="flex flex-wrap gap-2">{actions}</CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {children}
      </CardContent>
    </Card>
  )
}

export function DetailList({
  items,
  columns = 2,
}: {
  items: [string, React.ReactNode][]
  columns?: 2 | 3
}) {
  return (
    <dl
      className={cn(
        "grid gap-x-6 gap-y-4 sm:grid-cols-2",
        columns === 3 && "xl:grid-cols-3"
      )}
    >
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-medium break-words whitespace-pre-line">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function DataTable({
  columns,
  rows,
  empty,
  className,
}: {
  columns: (string | { label: string; className?: string; srOnly?: boolean })[]
  rows: { key: string; cells: React.ReactNode[] }[]
  empty: string
  className?: string
}) {
  const heads = columns.map((column) =>
    typeof column === "string" ? { label: column } : column
  )
  return (
    <div className={cn("border bg-card", className)}>
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            {heads.map((head) => (
              <TableHead
                key={head.label}
                className={cn("text-muted-foreground", head.className)}
              >
                {head.srOnly ? (
                  <span className="sr-only">{head.label}</span>
                ) : (
                  head.label
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              {row.cells.map((cell, index) => (
                <TableCell
                  key={heads[index]?.label ?? index}
                  className={heads[index]?.className}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={heads.length}
                className="py-10 text-center text-muted-foreground"
              >
                {empty}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}

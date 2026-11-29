const day = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Asia/Colombo",
})

export const formatDate = (value: string | null) =>
  value ? day.format(new Date(value)) : "—"

const dayTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Colombo",
})

export const formatDateTime = (value: string) => dayTime.format(new Date(value))

const money = new Intl.NumberFormat("en-LK", {
  style: "currency",
  currency: "LKR",
})

export const formatMoney = (value: number | null) =>
  value === null ? "—" : money.format(value)

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`

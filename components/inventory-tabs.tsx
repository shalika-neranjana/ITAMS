import { LinkTabs } from "@/components/page-parts"

/** Switches between devices recorded one by one and items counted in bulk. */
export function InventoryTabs({ active }: { active: "devices" | "bulk" }) {
  return (
    <LinkTabs
      label="Inventory"
      active={active}
      tabs={[
        { key: "devices", href: "/inventory", label: "Devices" },
        { key: "bulk", href: "/inventory/bulk", label: "Bulk items" },
      ]}
    />
  )
}

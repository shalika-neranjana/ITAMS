// Asset categories, types and the extra fields each type records.
// Pure data, used by the browser, the server and the setup script.

export type SpecField = { label: string } & (
  | { input?: "text" | "number" | "date" | "mac"; options?: never }
  | { input?: never; options: readonly string[] }
)

const computer: Record<string, SpecField> = {
  hostname: { label: "PC name (hostname)" },
  processor: { label: "Processor" },
  ram: { label: "RAM" },
  storage: { label: "Storage" },
  os: { label: "Operating system" },
  macAddress: { label: "MAC address", input: "mac" },
}

const pointing: Record<string, SpecField> = {
  connectionType: {
    label: "Connection type",
    options: ["USB wired", "Wireless (USB receiver)", "Bluetooth", "PS/2"],
  },
}

const printing: Record<string, SpecField> = {
  printerType: {
    label: "Printer type",
    options: ["Laser", "Inkjet", "Dot matrix", "Thermal", "Other"],
  },
  connectionType: {
    label: "Connection type",
    options: ["USB", "Network (wired)", "Wi-Fi"],
  },
}

const networkDevice: Record<string, SpecField> = {
  macAddress: { label: "MAC address", input: "mac" },
}

const length: Record<string, SpecField> = {
  length: { label: "Length" },
}

const capacity: Record<string, SpecField> = {
  capacity: { label: "Capacity" },
}

/** How a type is tracked: one record per item, a counted quantity, or either. */
export type Tracking = "individual" | "quantity" | "either"

type TypeInfo = {
  label: string
  tracking: Tracking
  fields?: Record<string, SpecField>
}

const one = (label: string, fields?: Record<string, SpecField>): TypeInfo => ({
  label,
  tracking: "individual",
  fields,
})
const bulk = (label: string, fields?: Record<string, SpecField>): TypeInfo => ({
  label,
  tracking: "quantity",
  fields,
})
const either = (
  label: string,
  fields?: Record<string, SpecField>
): TypeInfo => ({ label, tracking: "either", fields })

export const CATEGORIES = {
  computing: {
    label: "Computing devices",
    types: {
      desktop: one("Desktop PC", computer),
      laptop: one("Laptop", computer),
      server: one("Server", computer),
    },
  },
  display: {
    label: "Display devices",
    types: {
      monitor: one("Monitor", {
        screenSize: { label: "Screen size" },
        resolution: { label: "Resolution" },
      }),
      projector: one("Projector", { resolution: { label: "Resolution" } }),
    },
  },
  input: {
    label: "Input devices",
    types: {
      keyboard: either("Keyboard", pointing),
      mouse: either("Mouse", pointing),
      webcam: either("Webcam", pointing),
    },
  },
  power: {
    label: "Power equipment",
    types: {
      ups: one("UPS", {
        capacityVa: { label: "Capacity (VA)", input: "number" },
        batteryReplaced: { label: "Battery replacement date", input: "date" },
      }),
      power_adapter: either("Power adapter"),
      extension_cord: either("Extension cord", length),
    },
  },
  printing: {
    label: "Printing equipment",
    types: {
      printer: one("Printer", printing),
      scanner: one("Scanner", { connectionType: printing.connectionType }),
      multifunction: one("Multifunction printer", printing),
      toner: bulk("Printer toner"),
    },
  },
  network: {
    label: "Network equipment",
    types: {
      switch: one("Network switch", {
        ports: { label: "Number of ports", input: "number" },
        portSpeed: {
          label: "Port speed",
          options: ["100 Mbps", "1 Gbps", "2.5 Gbps", "10 Gbps"],
        },
        management: { label: "Management", options: ["Managed", "Unmanaged"] },
        poe: { label: "PoE support", options: ["Yes", "No"] },
        ...networkDevice,
      }),
      router: one("Router", networkDevice),
      access_point: one("Access point", networkDevice),
      firewall: one("Firewall", networkDevice),
    },
  },
  cables: {
    label: "Cables",
    types: {
      network_cable: bulk("Network cable", {
        cableCategory: {
          label: "Cable category",
          options: ["Cat5e", "Cat6", "Cat6a", "Cat7", "Cat8"],
        },
        ...length,
      }),
      hdmi_cable: bulk("HDMI cable", length),
      vga_cable: bulk("VGA cable", length),
      usb_cable: bulk("USB cable", length),
      power_cable: bulk("Power cable", length),
      cable_connector: bulk("Cable connector"),
      cable_tie: bulk("Cable tie", length),
    },
  },
  storage: {
    label: "Storage devices",
    types: {
      external_hdd: either("External HDD", capacity),
      ssd: either("SSD", capacity),
      pen_drive: either("Pen drive", capacity),
    },
  },
  components: {
    label: "Computer components",
    types: {
      ram: either("RAM", capacity),
      processor: either("Processor"),
      motherboard: either("Motherboard"),
      power_supply: either("Power supply", {
        wattage: { label: "Wattage (W)", input: "number" },
      }),
    },
  },
  other: {
    label: "Other equipment",
    types: {
      speaker: either("Speaker"),
      headset: either("Headset", pointing),
      other: either("Other IT equipment"),
      bulk_accessory: bulk("Bulk accessory"),
      consumable: bulk("Miscellaneous consumable"),
    },
  },
} satisfies Record<string, { label: string; types: Record<string, TypeInfo> }>

export type CategoryKey = keyof typeof CATEGORIES

export type TypeKey = {
  [C in CategoryKey]: keyof (typeof CATEGORIES)[C]["types"]
}[CategoryKey]

export const TYPES = Object.fromEntries(
  Object.entries(CATEGORIES).flatMap(([category, { types }]) =>
    Object.entries(types).map(([key, info]) => [key, { ...info, category }])
  )
) as Record<TypeKey, TypeInfo & { category: CategoryKey }>

/** The two kinds of record a type can be registered as. */
export type RecordKind = "individual" | "quantity"

/** Types allowed for one kind of record. */
export function typeKeys(kind: RecordKind) {
  return (Object.keys(TYPES) as TypeKey[]).filter((key) =>
    [kind, "either"].includes(TYPES[key].tracking)
  )
}

/** Those types as select options, grouped by category, less any switched off. */
export function typeGroups(kind: RecordKind, disabled: string[] = []) {
  const allowed = new Set<string>(
    typeKeys(kind).filter((key) => !disabled.includes(key))
  )
  return Object.values(CATEGORIES)
    .map(({ label, types }) => ({
      label,
      options: Object.entries(types)
        .filter(([key]) => allowed.has(key))
        .map(([key, info]): [string, string] => [key, info.label]),
    }))
    .filter((group) => group.options.length > 0)
}

export function categoryLabel(type: TypeKey) {
  return CATEGORIES[TYPES[type].category].label
}

/** The stored JSON as an object. Bad or missing data reads as empty. */
export function readSpecs(specs: string | null | undefined) {
  try {
    return JSON.parse(specs || "{}") as Record<string, string>
  } catch {
    return {}
  }
}

/** Label and value pairs for the fields that have a value. */
export function specEntries(type: TypeKey, specs: string | null | undefined) {
  const values = readSpecs(specs)
  return Object.entries(TYPES[type].fields ?? {})
    .filter(([key]) => values[key])
    .map(([key, field]): [string, string] => [field.label, values[key]])
}

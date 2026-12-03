// Names of the cookies that remember a person's interface choices. Kept apart
// from the client components that set them, so server pages can read them too.

export const SIDEBAR_COOKIE = "itams-sidebar"

export type View = "cards" | "table"

/** The cookie that remembers a list's chosen view. */
export const viewCookie = (list: string) => `itams-view-${list}`

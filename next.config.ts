import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  experimental: {
    // Asset attachments may be up to 4 MB, plus form overhead.
    serverActions: { bodySizeLimit: "4.5mb" },
  },
}

export default nextConfig

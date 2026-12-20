import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  async redirects() {
    return ["air-freight", "sea-freight"].map((slug) => ({
      source: "/services/" + slug,
      destination: "/sourcing",
      permanent: true,
    }));
  },
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  poweredByHeader: false,
};
export default nextConfig;

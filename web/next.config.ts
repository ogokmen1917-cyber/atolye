import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // /rapor tek başına bir ekran değildir; ilk rapora gider.
  async redirects() {
    return [{ source: "/rapor", destination: "/rapor/satis", permanent: false }];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

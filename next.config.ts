import type { NextConfig } from "next";

/**
 * NOTE (Next.js 16):
 * `cacheComponents` (PPR) is intentionally left disabled. Every module in this
 * hub is user-scoped, live data, so it is rendered as a client shell that talks
 * to Supabase directly. That keeps `next build` deterministic on Vercel and
 * avoids "uncached data outside <Suspense>" build failures.
 */
const nextConfig: NextConfig = {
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

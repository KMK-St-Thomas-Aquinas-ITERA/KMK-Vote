import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const isStaticExport = process.env.BUILD_TARGET === "static";

const nextConfig: NextConfig = {
  basePath: "/sora",
  trailingSlash: true,
  poweredByHeader: false,
  ...(isStaticExport
    ? {
        output: "export",
        images: { unoptimized: true },
      }
    : {
        redirects() {
          return [{ source: "/", destination: "/sora/", basePath: false, permanent: false }];
        },
        headers() {
          return [{ source: "/:path*", headers: securityHeaders }];
        },
        cacheComponents: true,
        partialPrefetching: true,
      }),
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  reactCompiler: true,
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

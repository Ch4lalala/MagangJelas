import type { NextConfig } from "next";

// CSP lengkapnya ditulis per halaman di proxy.ts
const securityHeaders = {
  "Content-Security-Policy": "frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=86400",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: Object.entries(securityHeaders).map(([key, value]) => ({
        key,
        value,
      })),
    },
  ],
  redirects: async () => [
    {
      source: "/lowongan/system-analyst-intern-partner-dot-co-id",
      destination: "/lowongan/system-analyst-intern-dot-indonesia",
      permanent: true,
    },
  ],
  output: "standalone",
  // Logonya sudah WebP kecil. Cloudflare tidak menyimpan /_next/image, tetapi menyimpan filenya langsung
  images: { unoptimized: true },
  // Tanpa ini, `next dev` menulis sendiri ke AGENTS.md
  agentRules: false,
  experimental: { agentUpgrade: false },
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

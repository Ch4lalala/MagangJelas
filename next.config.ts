import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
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

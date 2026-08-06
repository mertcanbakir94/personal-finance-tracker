import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Recharts ve Phosphor'u tree-shake et — bundle'ın %75'i Recharts
    optimizePackageImports: ["recharts", "@phosphor-icons/react", "date-fns"],
  },
};

export default nextConfig;

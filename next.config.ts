import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Development only: a second isolated session on 127.0.0.1 and testing from a phone on the
  // local network.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*"],
  // Pin the Turbopack root to this folder so it does not pick up a lockfile from a parent
  // directory.
  turbopack: {
    root: import.meta.dirname,
  },
  experimental: {
    // Tree-shake the heaviest dependencies.
    optimizePackageImports: ["recharts", "@phosphor-icons/react", "date-fns"],
  },
};

export default nextConfig;

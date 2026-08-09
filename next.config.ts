import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Turbopack kökü bu klasör. Sabitlenmezse yukarı doğru tarayıp ev dizinindeki
  // başıboş package-lock.json'u kök sanıyor ve her build'de uyarı basıyor.
  turbopack: {
    root: import.meta.dirname,
  },
  experimental: {
    // Recharts ve Phosphor'u tree-shake et — bundle'ın %75'i Recharts
    optimizePackageImports: ["recharts", "@phosphor-icons/react", "date-fns"],
  },
};

export default nextConfig;

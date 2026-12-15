import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Yalnızca dev (prod build'de etkisiz):
  //  · 127.0.0.1 — localhost çerezlerinden yalıtık ikinci bir oturum için
  //  · 192.168.*.* — telefondan aynı Wi-Fi üzerinden test (ana ekran modu
  //    gibi yalnızca gerçek cihazda görülen davranışlar). Yoksa statik
  //    chunk'lar 403 alır ve sayfa hydrate olmaz.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*"],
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

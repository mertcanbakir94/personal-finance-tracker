"use client";

import { type ReactNode, useState } from "react";
import { type Kullanici, Sidebar } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";

/** Apple iOS 27 kitindeki sidebar genişliği (Sidebars 507:26013). */
const GENIS = "260px";
/** Daraltılmış ikon rayı: 44'lük satır + 2×12 kap dolgusu, biraz pay. */
const DAR = "72px";

interface KabukProps {
  kullanici: Kullanici;
  children: ReactNode;
}

/**
 * Adaptif kabuk: masaüstünde daraltılabilir sidebar'lı dashboard, mobilde tab
 * bar'lı uygulama. Aynı rotalar, farklı kabuk.
 *
 * Daralma durumu neden burada: sidebar'ın genişliği ile ana içeriğin sol
 * boşluğu aynı sayıdan beslenir. Durum `Sidebar` içinde tutulsaydı içerik
 * haberdar olamazdı. Tek sayı `--yan-genislik` değişkeniyle her ikisine akar.
 *
 * Durum oturumluktur: uygulama içi gezinmede korunur (layout mount'ta kalır),
 * tam yeniden yüklemede sıfırlanır. Yeniden yüklemeye dayanıklı olması için
 * çerez + sunucuda okuma gerekir; şu an o karmaşıklığı taşımıyor.
 */
export function Kabuk({ kullanici, children }: KabukProps) {
  const [kapali, setKapali] = useState(false);

  return (
    <div
      className="min-h-dvh bg-[var(--bg-grouped)]"
      style={{ "--yan-genislik": kapali ? DAR : GENIS } as React.CSSProperties}
    >
      <Sidebar kapali={kapali} kapaliDegistir={setKapali} kullanici={kullanici} />

      <main className="transition-[margin] duration-[var(--sure-normal)] ease-ios md:ml-[var(--yan-genislik)]">
        <div className="mx-auto max-w-3xl px-4 pb-32 md:max-w-none md:px-8 md:pb-12">
          {children}
        </div>
      </main>

      <TabBar />
    </div>
  );
}

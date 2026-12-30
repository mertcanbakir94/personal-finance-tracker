"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { type AksiyonHedef, AksiyonSheet } from "@/components/layout/aksiyon-sheet";
import { BildirimSaglayici } from "@/components/layout/bildirimler";
import { CekipYenile } from "@/components/layout/cekip-yenile";
import { type Kullanici, Sidebar } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";
import type { HesapKaydi } from "@/features/hesaplar/tipler";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";

/** Sidebar width from the iOS 27 UI kit. */
const GENIS = "260px";
const DAR = "72px";

const KullaniciBaglami = createContext<Kullanici | null>(null);
const AksiyonBaglami = createContext<((hedef: AksiyonHedef) => void) | null>(null);

const GercekHesapBaglami = createContext<readonly HesapKaydi[]>([]);

export function useAksiyon(): (hedef?: AksiyonHedef) => void {
  const ac = useContext(AksiyonBaglami);
  if (!ac) throw new Error("useAksiyon yalnızca Kabuk içinde çağrılabilir");
  return (hedef: AksiyonHedef = "secim") => ac(hedef);
}

export function useKullanici(): Kullanici {
  const k = useContext(KullaniciBaglami);
  if (!k) throw new Error("useKullanici yalnızca Kabuk içinde çağrılabilir");
  return k;
}

export function useOrnekVeri(): boolean {
  return ornekVeriGorunur(useKullanici().rol, useContext(GercekHesapBaglami).length > 0);
}

export function useGercekHesaplar(): readonly HesapKaydi[] {
  return useContext(GercekHesapBaglami);
}

interface KabukProps {
  kullanici: Kullanici;
  hesapKayitlari: readonly HesapKaydi[];
  cikisYap: () => void;
  children: ReactNode;
}

export function Kabuk({ kullanici, hesapKayitlari, cikisYap, children }: KabukProps) {
  const [kapali, setKapali] = useState(false);
  const [aksiyon, setAksiyon] = useState<AksiyonHedef | null>(null);

  return (
    <KullaniciBaglami.Provider value={kullanici}>
      <GercekHesapBaglami.Provider value={hesapKayitlari}>
        <BildirimSaglayici>
          <AksiyonBaglami.Provider value={setAksiyon}>
            <div
              className="min-h-dvh bg-[var(--bg-grouped)]"
              style={{ "--yan-genislik": kapali ? DAR : GENIS } as React.CSSProperties}
            >
              <Sidebar
                kapali={kapali}
                kapaliDegistir={setKapali}
                kullanici={kullanici}
                cikisYap={cikisYap}
              />

              <main className="transition-[margin] duration-[var(--sure-normal)] ease-ios md:ml-[calc(var(--yan-genislik)+24px)]">
                <div className="mx-auto max-w-3xl px-4 pb-32 md:max-w-[1180px] md:px-8 md:pb-12">
                  {children}
                </div>
              </main>

              <CekipYenile />
              <TabBar aksiyonAc={() => setAksiyon("secim")} />
              <AksiyonSheet hedef={aksiyon} degistir={setAksiyon} />
            </div>
          </AksiyonBaglami.Provider>
        </BildirimSaglayici>
      </GercekHesapBaglami.Provider>
    </KullaniciBaglami.Provider>
  );
}

"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { type AksiyonHedef, AksiyonSheet } from "@/components/layout/aksiyon-sheet";
import { type Kullanici, Sidebar } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";

/** Apple iOS 27 kitindeki sidebar genişliği (Sidebars 507:26013). */
const GENIS = "260px";
/** Daraltılmış ikon rayı: 44'lük satır + 2×12 kap dolgusu, biraz pay. */
const DAR = "72px";

const KullaniciBaglami = createContext<Kullanici | null>(null);
const AksiyonBaglami = createContext<((hedef: AksiyonHedef) => void) | null>(null);

/**
 * Aksiyon sheet'ini açar. Argümansız çağrı seçim listesini gösterir; doğrudan
 * bir hedef verilirse ara adım atlanır — boş Özet'teki "İlk hesabını ekle"
 * CTA'sı kullanıcıyı üç seçenekli bir listeye düşürmemeli, hedefi zaten belli.
 */
export function useAksiyon(): (hedef?: AksiyonHedef) => void {
  const ac = useContext(AksiyonBaglami);
  if (!ac) throw new Error("useAksiyon yalnızca Kabuk içinde çağrılabilir");
  return (hedef: AksiyonHedef = "secim") => ac(hedef);
}

/**
 * Oturumdaki kullanıcı. Kabuk içindeki her istemci bileşeni okuyabilir —
 * profil ikonu, ayarlar hub'ı ve yönetici satırları aynı kaynaktan beslenir.
 * Veri yine server component'te okunuyor (AGENTS §5); bu yalnızca aşağıya
 * taşıma yolu, prop drilling'e alternatif.
 */
export function useKullanici(): Kullanici {
  const k = useContext(KullaniciBaglami);
  if (!k) throw new Error("useKullanici yalnızca Kabuk içinde çağrılabilir");
  return k;
}

interface KabukProps {
  kullanici: Kullanici;
  cikisYap: () => void;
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
 * Aksiyon sheet'i de burada: mobilde tab bar'ın ayrık **+** butonu, masaüstünde
 * sidebar'ın "Ekle" butonu **aynı** sheet'i açar. İki kabukta iki ayrı kopya
 * olsaydı içerikleri kaçınılmaz olarak birbirinden ayrışırdı.
 *
 * Durum oturumluktur: uygulama içi gezinmede korunur (layout mount'ta kalır),
 * tam yeniden yüklemede sıfırlanır.
 */
export function Kabuk({ kullanici, cikisYap, children }: KabukProps) {
  const [kapali, setKapali] = useState(false);
  const [aksiyon, setAksiyon] = useState<AksiyonHedef | null>(null);

  return (
    <KullaniciBaglami.Provider value={kullanici}>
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

          {/*
          Panel yüzdüğü için sol boşluk = panel genişliği + iki yandaki 12px iç
          boşluk. Sınıf LİTERAL yazılmalı: Tailwind sınıf adlarını kaynak
          metinden tarar, şablon dizesiyle kurulan ad hiç üretilmez.
        */}
          <main className="transition-[margin] duration-[var(--sure-normal)] ease-ios md:ml-[calc(var(--yan-genislik)+24px)]">
            {/*
              Mobil yatay marj 24px (kullanıcı kararı). Masaüstünde içerik
              sınırsız genişlemez: 1500px'lik ekranda kartlar geriliyor ve
              içleri boşluğa dönüşüyordu — okuma genişliği 1180'de kapanıyor.
            */}
            <div className="mx-auto max-w-3xl px-6 pb-32 md:max-w-[1180px] md:px-8 md:pb-12">
              {children}
            </div>
          </main>

          <TabBar aksiyonAc={() => setAksiyon("secim")} />
          <AksiyonSheet hedef={aksiyon} degistir={setAksiyon} />
        </div>
      </AksiyonBaglami.Provider>
    </KullaniciBaglami.Provider>
  );
}

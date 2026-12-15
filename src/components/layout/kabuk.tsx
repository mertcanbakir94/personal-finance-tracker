"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { type AksiyonHedef, AksiyonSheet } from "@/components/layout/aksiyon-sheet";
import { BildirimSaglayici } from "@/components/layout/bildirimler";
import { CekipYenile } from "@/components/layout/cekip-yenile";
import { type Kullanici, Sidebar } from "@/components/layout/sidebar";
import { TabBar } from "@/components/layout/tab-bar";
import type { HesapKaydi } from "@/features/hesaplar/tipler";
import { ornekVeriGorunur } from "@/lib/ornek-veri-kapisi";

/** Apple iOS 27 kitindeki sidebar genişliği (Sidebars 507:26013). */
const GENIS = "260px";
/** Daraltılmış ikon rayı: 44'lük satır + 2×12 kap dolgusu, biraz pay. */
const DAR = "72px";

const KullaniciBaglami = createContext<Kullanici | null>(null);
const AksiyonBaglami = createContext<((hedef: AksiyonHedef) => void) | null>(null);

/**
 * Kullanıcının Supabase'deki aktif hesapları.
 *
 * Layout'ta bir kez okunuyor ve iki işi birden görüyor: örnek veri kapısının
 * ikinci koşulu (dizi boş mu) ve "Ekle" akışlarının cüzdan/kart listesi. Ayrı
 * ayrı taşınsalardı aynı sorgu iki kez yapılır, üstelik biri tazelenip diğeri
 * bayat kalabilirdi.
 */
const GercekHesapBaglami = createContext<readonly HesapKaydi[]>([]);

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

/**
 * Faz 1 örnek verisi bu oturuma gösterilsin mi: yönetici **ve** henüz gerçek
 * hesabı yok.
 *
 * Kural burada değil `lib/ornek-veri-kapisi.ts`'te: aynı kararı sunucu
 * bileşenleri de veriyor (`oturumProfili()` sonucuyla) ve iki kopya olsaydı
 * biri değişip diğeri unutulduğunda sızıntı sessiz olurdu. Bu hook yalnızca
 * kuralı istemci bağlamına bağlıyor — iki girdisini de bağlamdan okuyup
 * tek fonksiyona veriyor.
 */
export function useOrnekVeri(): boolean {
  return ornekVeriGorunur(useKullanici().rol, useContext(GercekHesapBaglami).length > 0);
}

/**
 * Kullanıcının gerçek hesapları — "Ekle" akışlarının cüzdan ve kart listesi.
 *
 * 🔴 Bu hook olmadan gerçek cüzdanı olan kullanıcı "Gelir ekle"nin 2. adımında
 * *"Cüzdan tanımlı değil"* görüyordu: o listeler `lib/ornek-veri.ts`ten
 * besleniyor ve örnek veri kapısı gerçek hesap varken kapanıyor. Yani hesabını
 * ekleyen kullanıcı, tam da eklediği için listesini kaybediyordu.
 */
export function useGercekHesaplar(): readonly HesapKaydi[] {
  return useContext(GercekHesapBaglami);
}

interface KabukProps {
  kullanici: Kullanici;
  /**
   * Kullanıcının Supabase'deki aktif hesapları — layout'ta okunuyor
   * (AGENTS §5: veri çekme server component'te).
   */
  hesapKayitlari: readonly HesapKaydi[];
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
export function Kabuk({ kullanici, hesapKayitlari, cikisYap, children }: KabukProps) {
  const [kapali, setKapali] = useState(false);
  const [aksiyon, setAksiyon] = useState<AksiyonHedef | null>(null);

  return (
    <KullaniciBaglami.Provider value={kullanici}>
      <GercekHesapBaglami.Provider value={hesapKayitlari}>
        {/*
          🔴 BİLDİRİM KUYRUĞU KABUKTA, SAYFADA DEĞİL. Kayıt akışlarının çoğu
          bitince `router.push()`/`refresh()` çağırıyor; sağlayıcı sayfada
          olsaydı bileşen sökülür ve onay doğduğu anda kaybolurdu.

          `AksiyonBaglami`nin DIŞINDA: sheet'ler bildirim gönderiyor, tersi
          değil — sarma sırası bağımlılık yönünü de yazıyor.
        */}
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

              {/*
              Panel yüzdüğü için sol boşluk = panel genişliği + iki yandaki 12px
              iç boşluk. Sınıf LİTERAL yazılmalı: Tailwind sınıf adlarını kaynak
              metinden tarar, şablon dizesiyle kurulan ad hiç üretilmez.
            */}
              <main className="transition-[margin] duration-[var(--sure-normal)] ease-ios md:ml-[calc(var(--yan-genislik)+24px)]">
                {/*
                Mobil yatay marj **16px** (kullanıcı kararı 11 Ağu 2026: *"genel
                margini 28px … 16px'e düşür"*; ölçtüğü 28 ölçekli bir
                görüntüden, koddaki gerçek değer 24'tü). 24 dar ekranda fazla
                yer yiyordu: 320px'te kart içi 232px'e düşüyor ve hesap adına
                yalnızca 44px kalıyordu. 16'da her yandan 8px geri geliyor.

                Masaüstünde `md:px-8` KORUNDU: talep mobil içindi ve geniş
                ekranda kenar boşluğu okuma konforunun parçası. İçerik yine
                sınırsız genişlemiyor — 1500px'lik ekranda kartlar geriliyor ve
                içleri boşluğa dönüşüyordu, okuma genişliği 1180'de kapanıyor.
              */}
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

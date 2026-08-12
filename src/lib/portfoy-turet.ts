import type { Kurus } from "@/lib/para";
import {
  type Lot,
  lotTutari,
  type Pozisyon,
  SINIF_SIRASI,
  type SinifOzeti,
  VARLIK_SINIFI_ADI,
} from "@/lib/portfoy-veri";

/**
 * Portföy türetmeleri — pozisyon ve lot listesinden hesaplanan HER ŞEY.
 *
 * 🔴 NEDEN AYRI MODÜL
 *
 * Bu değerler `portfoy-veri.ts`te modül seviyesinde SABİTTİ: örnek diziden bir
 * kez hesaplanıyor, ekran doğrudan onları okuyordu. Gerçek veriye geçerken
 * sabitleri fonksiyona çevirmek gerekti — ama mantığı kopyalamak iki doğruluk
 * kaynağı üretirdi (biri örnek, biri gerçek; biri değişip diğeri unutulur).
 *
 * Artık tek kaynak burası. Örnek veri de gerçek veri de aynı fonksiyondan
 * geçiyor, yani "örnekte doğru görünen ama canlıda yanlış hesaplanan" bir
 * fark oluşamaz.
 */

export interface PortfoyTuretilmis {
  fiyatliPozisyonlar: readonly Pozisyon[];
  fiyatsizPozisyonlar: readonly Pozisyon[];
  portfoyPiyasaDegeri: Kurus;
  portfoyMaliyeti: Kurus;
  portfoyKz: Kurus;
  portfoyKzOran: number;
  toplamTemettu: Kurus;
  sinifOzetleri: readonly SinifOzeti[];
  kzKatkisi: readonly { etiket: string; kazanc: number; kayip: number }[];
  yillikHareket: readonly { etiket: string; alis: number; satis: number; temettu: number }[];
  yatirimDagilimi: readonly { ad: string; deger: number }[];
  toplamYatirimDegeri: Kurus;
}

/**
 * K/Z katkısı — işaretli yığın çubuk için İKİ seri.
 *
 * Tek seri yeterdi ama kazanç ve kayıp aynı renkte çıkardı; sıfır çizgisinin
 * altı/üstü tek başına renk körlüğünde ayırt edilebilir bir sinyal değil
 * (WCAG 1.4.1). İki seri hem rengi hem lejant metnini ayırıyor.
 */
function kzKatkisiKur(fiyatli: readonly Pozisyon[]) {
  return [...fiyatli]
    .sort((a, b) => Number((b.kz ?? 0n) - (a.kz ?? 0n)))
    .map((p) => ({
      etiket: p.sembol,
      kazanc: Number(p.kz ?? 0n) > 0 ? Number(p.kz) : 0,
      kayip: Number(p.kz ?? 0n) < 0 ? Number(p.kz) : 0,
    }));
}

/**
 * Yıllara göre alım · satım · temettü.
 *
 * Satış NEGATİF: sıfır çizgisi anlamın kendisi — üstü portföye giren para,
 * altı çıkan.
 */
function yillikHareketKur(lotlar: readonly Lot[]) {
  const yillar = new Map<
    string,
    { etiket: string; alis: number; satis: number; temettu: number }
  >();

  for (const lot of [...lotlar].sort((a, b) => a.tarih.localeCompare(b.tarih))) {
    const yil = lot.tarih.slice(0, 4);
    const satir = yillar.get(yil) ?? { etiket: yil, alis: 0, satis: 0, temettu: 0 };

    const tutar = Number(lotTutari(lot));
    if (lot.islem === "temettu") satir.temettu += tutar;
    else if (lot.islem === "alis") satir.alis += tutar;
    else satir.satis -= tutar;

    yillar.set(yil, satir);
  }

  return [...yillar.values()];
}

/** Pozisyon listesinin bölümleri — boş sınıf hiç dönmez. */
function sinifOzetleriKur(pozisyonlar: readonly Pozisyon[]): SinifOzeti[] {
  return SINIF_SIRASI.map((sinif) => {
    const grup = pozisyonlar.filter((p) => p.sinif === sinif);
    const fiyatli = grup.filter((p) => p.deger !== null);
    return {
      sinif,
      pozisyonlar: grup,
      deger: fiyatli.length === 0 ? null : fiyatli.reduce((t, p) => t + (p.deger ?? 0n), 0n),
      kz: fiyatli.length === 0 ? null : fiyatli.reduce((t, p) => t + (p.kz ?? 0n), 0n),
    };
  }).filter((o) => o.pozisyonlar.length > 0);
}

export function portfoyTuret(
  pozisyonlar: readonly Pozisyon[],
  lotlar: readonly Lot[],
): PortfoyTuretilmis {
  const fiyatliPozisyonlar = pozisyonlar.filter((p) => p.deger !== null);

  /* 🔴 Fiyatı çekilemeyen pozisyon TOPLAMA KATILMAZ — 1:1 ya da sıfır
     varsayılmaz (AGENTS §3). Kaç tanesinin eksik olduğu ekranda ayrıca
     yazıyor; sessizce dışarıda bırakmak toplamı sahte bir kesinlikle
     gösterirdi. */
  const fiyatsizPozisyonlar = pozisyonlar.filter((p) => p.deger === null);

  const portfoyPiyasaDegeri = fiyatliPozisyonlar.reduce((t, p) => t + (p.deger ?? 0n), 0n);
  const portfoyMaliyeti = fiyatliPozisyonlar.reduce((t, p) => t + p.maliyet, 0n);
  const portfoyKz = portfoyPiyasaDegeri - portfoyMaliyeti;

  const sinifOzetleri = sinifOzetleriKur(pozisyonlar);

  /*
   * 🔴 DAĞILIM POZİSYONDAN, HESAP BAKİYESİNDEN DEĞİL.
   *
   * Örnek veride bu donut hesap bakiyelerinden çiziliyordu; böylece vadeli
   * mevduat ve döviz de dilim alıyordu. Gerçek veride şu an yalnızca hisse ve
   * fon kalıcılaşıyor (döviz/altın/vadeli hesap bakiyesi olarak modelleniyor,
   * yazma yolları henüz yok). Var olmayan dilimleri çizmek yerine
   * pozisyonların sınıf kırılımı gösteriliyor — eksik ama YANLIŞ değil.
   * O ürünler kalıcılaşınca dağılım hesap tarafına döner.
   */
  const yatirimDagilimi = sinifOzetleri
    .filter((o) => o.deger !== null)
    .map((o) => ({ ad: VARLIK_SINIFI_ADI[o.sinif], deger: Number(o.deger ?? 0n) }))
    .sort((a, b) => b.deger - a.deger);

  return {
    fiyatliPozisyonlar,
    fiyatsizPozisyonlar,
    portfoyPiyasaDegeri,
    portfoyMaliyeti,
    portfoyKz,
    /* Oran veriden türetilir: sabit bir yüzde, tutarla çelişen bir delta
       üretirdi. */
    portfoyKzOran: portfoyMaliyeti === 0n ? 0 : Number(portfoyKz) / Number(portfoyMaliyeti),
    toplamTemettu: pozisyonlar.reduce((t, p) => t + p.temettu, 0n),
    sinifOzetleri,
    kzKatkisi: kzKatkisiKur(fiyatliPozisyonlar),
    yillikHareket: yillikHareketKur(lotlar),
    yatirimDagilimi,
    toplamYatirimDegeri: portfoyPiyasaDegeri,
  };
}

import type { IkonAdi } from "@/components/ikon";
import type { Surum } from "./navigasyon";

/**
 * Kullanıcının takip ettiği her şeyin sınıflandırması — tek kaynak.
 * Şemadaki `hesap_grubu` ve `hesap_tipi` enum'larıyla birebir aynı olmak zorunda
 * (`supabase/migrations/20260808180000_hesap_gruplari.sql`).
 *
 * 🔴 DÖRT TEMEL KATEGORİ, İKİ FARKLI EKSEN
 *
 * Dördü tek listede duruyor ama aynı türden şeyler değiller ve bu ayrım kodda
 * korunmak zorunda:
 *
 * | Kategori | Ne | Karşılığı |
 * |---|---|---|
 * | Cüzdan | boşta duran TL | hesap grubu |
 * | Yatırım | değer saklayan varlıklar | hesap grubu |
 * | Gider | borçlanma araçları + harcama | hesap grubu **ve** işlem tipi |
 * | Gelir | para girişi | **yalnızca** işlem tipi |
 *
 * Gelir'in hesabı yoktur — bir akıştır, `islemler` tablosuna yazılır (V1).
 * Gider ise iki yüzlü: kredi kartı bir HESAP (net servete negatif girer),
 * market alışverişi bir İŞLEM. İkisi de "gider" başlığı altında toplanıyor
 * çünkü kullanıcı için ikisi de aynı şey: para çıkışı.
 */

/** Hesabı olan gruplar. Gelir burada YOK — akıştır, bakiyesi olmaz. */
export type HesapGrubu = "cuzdan" | "yatirim" | "gider";

export type HesapTipi =
  // cüzdan
  | "vadesiz"
  | "nakit"
  // yatırım
  | "vadeli"
  | "doviz"
  | "degerli_maden"
  | "yatirim_fonu"
  | "hisse"
  | "varlik"
  // gider
  | "kredi_karti"
  | "kmh"
  | "kredi";

/**
 * Grup → tipler. Sıra ekranda görünen sıradır; her grubun en sık kullanılanı
 * başta durur (kritik yolda kararsızlığı azaltır).
 */
export const GRUP_TIPLERI: Record<HesapGrubu, readonly HesapTipi[]> = {
  cuzdan: ["vadesiz", "nakit"],
  yatirim: ["degerli_maden", "doviz", "hisse", "yatirim_fonu", "vadeli", "varlik"],
  gider: ["kredi_karti", "kmh", "kredi"],
};

/** Tip → grup. `GRUP_TIPLERI`den türetilir; iki liste elle senkron tutulmaz. */
export const TIP_GRUBU = Object.fromEntries(
  (Object.entries(GRUP_TIPLERI) as [HesapGrubu, readonly HesapTipi[]][]).flatMap(([grup, tipler]) =>
    tipler.map((tip) => [tip, grup] as const),
  ),
) as Record<HesapTipi, HesapGrubu>;

/** Kullanıcıya görünen tip adı — terim tutarlılığı (feature-listesi §7). */
export const HESAP_TIPI_ADI: Record<HesapTipi, string> = {
  vadesiz: "Vadesiz",
  nakit: "Nakit",
  vadeli: "Vadeli mevduat",
  doviz: "Döviz",
  degerli_maden: "Değerli maden",
  yatirim_fonu: "Yatırım fonu",
  hisse: "Hisse",
  varlik: "Varlık",
  kredi_karti: "Kredi kartı",
  kmh: "KMH",
  kredi: "Kredi",
};

export const HESAP_TIPI_IKONU: Record<HesapTipi, IkonAdi> = {
  vadesiz: "bank",
  nakit: "wallet",
  vadeli: "piggy-bank",
  doviz: "coins",
  degerli_maden: "gem",
  yatirim_fonu: "chart-line-up",
  hisse: "chart-histogram",
  varlik: "home",
  kredi_karti: "credit-card",
  kmh: "credit-card",
  kredi: "bank",
};

/** Kullanıcıya görünen grup adı. */
export const GRUP_ADI: Record<HesapGrubu, string> = {
  cuzdan: "Cüzdan",
  yatirim: "Yatırım",
  gider: "Gider",
};

/** İşlem tipi — akış. Hesap değil, hareket. */
export type IslemTipi = "gelir" | "gider";

/**
 * "Ekle" modalının dört başlığı.
 *
 * Gelir ve gider **V0'a alındı** (kullanıcı kararı, 2026-08-08): ürün artık
 * yalnızca net servet fotoğrafı değil, akışı da kaydediyor. Sürüm kapısı
 * duruyor ama dördü de `0` — ileride bir kategori eklenirse (ör. "Bütçe")
 * kapı hazır.
 */
export interface EkleKategorisi {
  anahtar: HesapGrubu | IslemTipi;
  etiket: string;
  aciklama: string;
  ikon: IkonAdi;
  tile: string;
  gelir: Surum;
}

export const EKLE_KATEGORILERI: readonly EkleKategorisi[] = [
  {
    anahtar: "gelir",
    etiket: "Gelir",
    aciklama: "Maaş, kira, temettü — para girişi",
    ikon: "arrow-trend-up",
    tile: "var(--green-metin)",
    gelir: 0,
  },
  {
    anahtar: "gider",
    etiket: "Gider",
    aciklama: "Harcama, kredi kartı, kredi",
    ikon: "credit-card",
    tile: "var(--red-metin)",
    gelir: 0,
  },
  {
    anahtar: "cuzdan",
    etiket: "Cüzdan",
    aciklama: "Boşta duran TL — vadesiz hesap, nakit",
    ikon: "wallet",
    tile: "var(--blue-aksiyon)",
    gelir: 0,
  },
  {
    anahtar: "yatirim",
    etiket: "Yatırım",
    aciklama: "Değerli maden, döviz, hisse, fon, vadeli",
    ikon: "chart-line-up",
    tile: "var(--indigo)",
    gelir: 0,
  },
];

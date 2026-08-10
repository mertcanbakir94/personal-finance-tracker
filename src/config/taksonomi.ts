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
 * "Ekle" listesinin beş satırı — **iki bölüm**.
 * Tam gerekçe: `../../../03-urun/akislar/ekle-akislari.md` §1.1.
 *
 * 🔴 Beş satır tek listede yarışmıyor. İkisi bir **hareket** kaydediyor (günlük
 * ya da aylık tekrarlanan), üçü **kalıcı bir kayıt** açıyor (kurulumda bir kez,
 * sonra nadiren). Sırasız tek listede kullanıcı her açılışta beş seçeneği baştan
 * okuyordu; bölünmüş listede göz doğrudan ilgili bölüme gidiyor.
 *
 * `kredi_karti` bu turda eklendi: taksonomide tip, şemada `kredi_karti_detay`
 * tablosu vardı ama kullanıcıya ulaşan bir yol yoktu — Gider'de "kartla ödedim"
 * denemiyordu (kullanıcı kararı 2026-08-10).
 */
export type EkleBolumu = "hareket" | "hesap";

/**
 * "Ekle" listesinin satır anahtarı. `HesapGrubu`dan bilerek ayrı:
 * burada `gider` bir **işlem tipi** (harcama kaydı), kredi kartı ise kendi
 * satırı — `gider` grubunun içinde gizlenmiş bir hesap tipi değil.
 */
export type EkleAnahtari = "gelir" | "gider" | "yatirim" | "cuzdan" | "kredi_karti";

export interface EkleKategorisi {
  anahtar: EkleAnahtari;
  etiket: string;
  aciklama: string;
  ikon: IkonAdi;
  tile: string;
  bolum: EkleBolumu;
  gelir: Surum;
}

export const EKLE_BOLUM_ADI: Record<EkleBolumu, string> = {
  hareket: "Para hareketi",
  hesap: "Varlık ve hesap",
};

export const EKLE_KATEGORILERI: readonly EkleKategorisi[] = [
  {
    anahtar: "gelir",
    etiket: "Gelir",
    // 🔴 "temettü" bu satırdan çıkarıldı: temettü bir pozisyonun getirisi;
    // gelir olarak da yazılsaydı aynı para iki kez sayılırdı.
    aciklama: "Maaş, kira geliri, ek iş",
    ikon: "arrow-trend-up",
    tile: "var(--green-metin)",
    bolum: "hareket",
    gelir: 0,
  },
  {
    anahtar: "gider",
    etiket: "Gider",
    aciklama: "Nakit ya da kredi kartıyla harcama",
    ikon: "arrow-trend-down",
    tile: "var(--red-metin)",
    bolum: "hareket",
    gelir: 0,
  },
  {
    anahtar: "yatirim",
    etiket: "Yatırım",
    aciklama: "Döviz, altın, hisse, fon, vadeli mevduat",
    ikon: "chart-line-up",
    tile: "var(--indigo)",
    bolum: "hesap",
    gelir: 0,
  },
  {
    anahtar: "cuzdan",
    etiket: "Cüzdan",
    // ₺ işareti bilerek burada: kullanıcı satıra dokunmadan dövizi nereye
    // gireceğini öğreniyor.
    aciklama: "Boşta duran ₺ — vadesiz hesap, nakit",
    ikon: "wallet",
    tile: "var(--blue-aksiyon)",
    bolum: "hesap",
    gelir: 0,
  },
  {
    anahtar: "kredi_karti",
    etiket: "Kredi kartı",
    aciklama: "Banka, limit, kesim günü",
    ikon: "credit-card",
    tile: "var(--orange)",
    bolum: "hesap",
    gelir: 0,
  },
];

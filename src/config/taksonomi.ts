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
 * "Ekle" listesinin altı satırı — **iki bölüm**.
 * Tam gerekçe: `../../../03-urun/akislar/ekle-akislari.md` §1.1.
 *
 * 🔴 Satırlar tek listede yarışmıyor. İkisi bir **hareket** kaydediyor (günlük
 * ya da aylık tekrarlanan), dördü **varlık ve hesap** tarafında duruyor
 * (kurulumda ya da ayda bir). Sırasız tek listede kullanıcı her açılışta
 * hepsini baştan okuyordu; bölünmüş listede göz doğrudan ilgili bölüme gidiyor.
 *
 * `kredi_karti` 10 Ağu 2026'da eklendi: taksonomide tip, şemada
 * `kredi_karti_detay` tablosu vardı ama kullanıcıya ulaşan bir yol yoktu —
 * Gider'de "kartla ödedim" denemiyordu (kullanıcı kararı).
 *
 * `nakit` 11 Ağu 2026'da eklendi ve liste beşten altıya çıktı (kullanıcı
 * kararı). Aynı turda `cuzdan` satırı `hesap` oldu.
 */
export type EkleBolumu = "hareket" | "hesap";

/**
 * "Ekle" listesinin satır anahtarı. `HesapGrubu`dan bilerek ayrı:
 * burada `gider` bir **işlem tipi** (harcama kaydı), kredi kartı ise kendi
 * satırı — `gider` grubunun içinde gizlenmiş bir hesap tipi değil.
 *
 * 🔴 `cuzdan` → `hesap` (11 Ağu 2026, kullanıcı kararı). Anahtar etiketle
 * birlikte değişti çünkü "cüzdan" kelimesinin anlamı değişti: artık bir hesabın
 * TÜRÜ değil, **hesaplardaki toplam nakit** demek (`/cuzdan` sayfası). Satırın
 * açtığı akış bir banka hesabı tanımlıyor; adı da onu söylüyor.
 *
 * 🔴 `nakit` YENİ ve hesap AÇMIYOR: var olan bir hesabın güncel nakit tutarını
 * yazıyor (bugüne bakiye snapshot'ı). Listede yine "Varlık ve hesap"
 * bölümünde, Yatırım'ın hemen altında — kullanıcı kararı.
 */
export type EkleAnahtari = "gelir" | "gider" | "yatirim" | "nakit" | "hesap" | "kredi_karti";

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
    /*
     * 🔴 Yatırım'ın HEMEN ALTINDA duruyor — kullanıcı kararı 11 Ağu 2026:
     * *"Genel 'Ekle' aksiyonunda nakit olarak ayrı bir seçenek çıkacak.
     * Yatırım ın hemen altına alınabilir şimdilik."*
     *
     * Satır bir hesap açmıyor, var olan bir hesabın güncel nakit tutarını
     * yazıyor. Yine de "Varlık ve hesap" bölümünde: kullanıcının kafasında
     * nakit bir para hareketi değil, hesabın o anki hâli.
     */
    anahtar: "nakit",
    etiket: "Nakit",
    aciklama: "Bir hesaptaki güncel ₺ tutarını gir",
    ikon: "wallet",
    tile: "var(--green-metin)",
    bolum: "hesap",
    gelir: 0,
  },
  {
    /*
     * Eski adı "Cüzdan"dı; 11 Ağu 2026'da "Hesaplar" oldu (kullanıcı kararı).
     * Gerekçe: "Cüzdan" artık bir hesap türünün değil, **hesaplardaki toplam
     * nakdin** adı (`/cuzdan` sayfası). Aynı kelimenin hem sayfayı hem tek bir
     * hesabı adlandırması modeli bulandırıyordu.
     *
     * ₺ işareti bilerek açıklamada: kullanıcı satıra dokunmadan dövizi nereye
     * gireceğini öğreniyor. Akış artık nakit türü sormuyor, doğrudan bankayla
     * başlıyor (`form/hesap-ekle-sheet.tsx`).
     */
    anahtar: "hesap",
    etiket: "Hesaplar",
    aciklama: "Banka hesabı tanımla — yalnızca ₺",
    ikon: "bank",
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

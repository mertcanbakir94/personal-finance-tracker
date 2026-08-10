import type { IkonAdi } from "@/components/ikon";
import type { HesapTipi } from "./taksonomi";

/**
 * Yatırım ürün ağacı — **ana ürün → alt ürün → detay alanları**.
 * Tam gerekçe: `../../../03-urun/akislar/ekle-akislari.md` §4.3.
 *
 * 🔴 KULLANICIYA İLK SORULAN ŞEY "NE ALDIN", İŞLEM TİPİ DEĞİL.
 *
 * Eski form ilk soruda `ALIŞ · SATIŞ · TEMETTÜ · BEDELSİZ · BEDELLİ · SPLIT`
 * gösteriyordu. Bunlar BIST **kurumsal aksiyonları**: girişlerin ~%1'i, üstelik
 * altın/döviz/vadeli mevduat için tamamen anlamsız. Kullanıcının kafasındaki
 * soru "ne aldım", muhasebe olayının türü değil.
 *
 * `bedelsiz`, `bedelli`, `split` ve `fon_birlesme` şema enum'ında duruyor
 * (`yatirim_islem_tipi`) — kaldırılmadı, yalnızca giriş noktası değişti:
 * `/portfoy/[sembol]` detayındaki "Kurumsal aksiyon ekle". Pozisyon zaten
 * oradayken sormak, kritik yolda sormaktan doğru.
 */

export type AnaUrun = "doviz" | "altin" | "hisse" | "fon" | "vadeli";

/** 2. adımın nasıl seçildiği. Ürün ağacının şeklini bu belirliyor. */
export type AltSecimBicimi =
  /** Sabit, kısa liste — döviz ve altın */
  | "liste"
  /** Sembol/kod araması — hisse ve fon */
  | "arama"
  /** Banka listesi — vadeli mevduat */
  | "banka";

export interface AnaUrunTanimi {
  anahtar: AnaUrun;
  ad: string;
  /** Seçim satırının altındaki tek satır — kullanıcı ne seçtiğini bilsin */
  aciklama: string;
  ikon: IkonAdi;
  /** Kayıt hangi hesap tipini açar (`config/taksonomi.ts` ile aynı enum) */
  hesapTipi: HesapTipi;
  /** 2. adımın başlığı — "Alt ürün" gibi soyut bir kelime kullanıcıya bir şey söylemez */
  altBaslik: string;
  altSecim: AltSecimBicimi;
}

export const ANA_URUNLER: readonly AnaUrunTanimi[] = [
  {
    anahtar: "doviz",
    ad: "Döviz",
    aciklama: "Dolar, euro, sterlin",
    ikon: "coins",
    hesapTipi: "doviz",
    altBaslik: "Hangi döviz",
    altSecim: "liste",
  },
  {
    anahtar: "altin",
    ad: "Altın",
    aciklama: "Gram, çeyrek, yarım, tam, cumhuriyet",
    ikon: "gem",
    hesapTipi: "degerli_maden",
    altBaslik: "Hangi altın",
    altSecim: "liste",
  },
  {
    anahtar: "hisse",
    ad: "Hisse",
    aciklama: "BIST'te işlem gören paylar",
    ikon: "chart-histogram",
    hesapTipi: "hisse",
    altBaslik: "Hangi hisse",
    altSecim: "arama",
  },
  {
    anahtar: "fon",
    ad: "Fon",
    aciklama: "TEFAS yatırım fonları",
    ikon: "chart-line-up",
    hesapTipi: "yatirim_fonu",
    altBaslik: "Hangi fon",
    altSecim: "arama",
  },
  {
    anahtar: "vadeli",
    ad: "Vadeli mevduat",
    aciklama: "Belirli vadeye bağlanmış para",
    ikon: "piggy-bank",
    hesapTipi: "vadeli",
    altBaslik: "Hangi banka",
    altSecim: "banka",
  },
];

export interface AltUrun {
  anahtar: string;
  ad: string;
  /** Fiyat sorgusunda kullanılacak sembol (`fiyatlar.sembol`) */
  kod: string;
  /** Miktarın birimi — "USD", "gram", "adet" */
  birim: string;
  /**
   * Yalnızca altın: bir adedin **gram karşılığı**.
   * Çeyrek/yarım/tam sikkeler kendi fiyatlarıyla alınır ama değerleme gram
   * altın üzerinden yapılır; bu katsayı olmadan çeyreği gram altınla aynı
   * seride gösteremeyiz. Değerler TR darphane standardı.
   */
  gramKarsiligi?: number;
}

/** 🔴 İlk fazda **yalnızca üç döviz** — kullanıcı kararı 10 Ağu 2026. */
export const DOVIZLER: readonly AltUrun[] = [
  { anahtar: "usd", ad: "Dolar", kod: "USD", birim: "USD" },
  { anahtar: "eur", ad: "Euro", kod: "EUR", birim: "EUR" },
  { anahtar: "gbp", ad: "Sterlin", kod: "GBP", birim: "GBP" },
];

export const ALTINLAR: readonly AltUrun[] = [
  { anahtar: "gram", ad: "Gram altın", kod: "XAU_GRAM", birim: "gram", gramKarsiligi: 1 },
  { anahtar: "ceyrek", ad: "Çeyrek", kod: "XAU_CEYREK", birim: "adet", gramKarsiligi: 1.75 },
  { anahtar: "yarim", ad: "Yarım", kod: "XAU_YARIM", birim: "adet", gramKarsiligi: 3.5 },
  { anahtar: "tam", ad: "Tam", kod: "XAU_TAM", birim: "adet", gramKarsiligi: 7 },
  {
    anahtar: "cumhuriyet",
    ad: "Cumhuriyet",
    kod: "XAU_CUMHURIYET",
    birim: "adet",
    gramKarsiligi: 7.216,
  },
];

/** Sabit listeli ana ürünlerin alt ürünleri. Arama ve banka yolları boş döner. */
export function altUrunler(ana: AnaUrun): readonly AltUrun[] {
  if (ana === "doviz") return DOVIZLER;
  if (ana === "altin") return ALTINLAR;
  return [];
}

export interface IslemSecenegi {
  deger: string;
  etiket: string;
}

/**
 * 3. adımın işlem seçenekleri — **ana ürüne göre**.
 *
 * Temettü yalnızca hissede var: gelir listesinden çıkarıldığı için (çift sayım)
 * girilecek tek yer burası. Vadeli mevduatta işlem seçimi hiç yok — mevduat
 * açılır ya da açılmaz, "satış"ı yoktur.
 */
export const ISLEM_SECENEKLERI: Record<AnaUrun, readonly IslemSecenegi[]> = {
  doviz: [
    { deger: "alis", etiket: "Alış" },
    { deger: "satis", etiket: "Satış" },
  ],
  altin: [
    { deger: "alis", etiket: "Alış" },
    { deger: "satis", etiket: "Satış" },
  ],
  hisse: [
    { deger: "alis", etiket: "Alış" },
    { deger: "satis", etiket: "Satış" },
    { deger: "temettu", etiket: "Temettü" },
  ],
  fon: [
    { deger: "alis", etiket: "Alış" },
    { deger: "satis", etiket: "Satış" },
  ],
  vadeli: [],
};

/**
 * Miktar ve fiyat alanlarının etiketleri — ürüne göre değişir.
 * "Adet" ve "Birim fiyat" her ürüne uymuyor: dövizde fiyatın karşılığı kur,
 * fonda adet değil pay var. Yanlış etiket kullanıcıya yanlış sayı yazdırır.
 */
export const MIKTAR_ETIKETI: Record<AnaUrun, string> = {
  doviz: "Miktar",
  altin: "Adet",
  hisse: "Adet",
  fon: "Pay adedi",
  vadeli: "Anapara",
};

export const FIYAT_ETIKETI: Record<AnaUrun, string> = {
  doviz: "Kur",
  altin: "Birim fiyat",
  hisse: "Birim fiyat",
  fon: "Pay fiyatı",
  vadeli: "Faiz oranı",
};

/**
 * Alt ürünü seçilince gösterilecek bağlam notu. Boş dize = not yok.
 * Ton sakin ve nötr: uyarı değil, kullanıcının bilmesi gereken bir gerçek.
 */
export const URUN_NOTU: Partial<Record<AnaUrun, string>> = {
  fon: "Fon fiyatları günde bir kez, ertesi gün açıklanır.",
  vadeli: "Vade bitince ne olacağını sen karar verirsin — uygulama otomatik yenilemez.",
};

/** Ana ürün anahtarından tanımı bul. */
export function anaUrunTanimi(ana: AnaUrun): AnaUrunTanimi {
  const bulunan = ANA_URUNLER.find((u) => u.anahtar === ana);
  // Tip birleşimi kapalı olduğu için bu dal erişilemez; yine de sessiz
  // `undefined` dönmektense patlaması iyi — imkânsız durum gizlenmesin.
  if (!bulunan) throw new Error(`Bilinmeyen ana ürün: ${ana}`);
  return bulunan;
}

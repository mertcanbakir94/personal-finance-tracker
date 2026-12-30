import type { IkonAdi } from "@/components/ikon";
import type { HesapTipi } from "./taksonomi";

/** Investment product tree: product, sub-product, detail fields. */

export type AnaUrun = "doviz" | "altin" | "hisse" | "fon" | "vadeli";

export type AltSecimBicimi =
  | "liste"
  | "arama"
  /** Bank list, for time deposits */
  | "banka";

export interface AnaUrunTanimi {
  anahtar: AnaUrun;
  ad: string;
  aciklama: string;
  ikon: IkonAdi;
  hesapTipi: HesapTipi;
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
  kod: string;
  birim: string;
  gramKarsiligi?: number;
}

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

export function altUrunler(ana: AnaUrun): readonly AltUrun[] {
  if (ana === "doviz") return DOVIZLER;
  if (ana === "altin") return ALTINLAR;
  return [];
}

export interface IslemSecenegi {
  deger: string;
  etiket: string;
}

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

export const URUN_NOTU: Partial<Record<AnaUrun, string>> = {
  fon: "Fon fiyatları günde bir kez, ertesi gün açıklanır.",
  vadeli: "Vade bitince ne olacağını sen karar verirsin — uygulama otomatik yenilemez.",
};

export function anaUrunTanimi(ana: AnaUrun): AnaUrunTanimi {
  const bulunan = ANA_URUNLER.find((u) => u.anahtar === ana);
  if (!bulunan) throw new Error(`Bilinmeyen ana ürün: ${ana}`);
  return bulunan;
}

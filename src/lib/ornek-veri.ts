/** Synthetic sample data for the design previews. Contains no real financial data. */

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Dilim } from "@/components/grafik/seri";
import { type HesapGrubu, type HesapTipi, type IslemTipi, TIP_GRUBU } from "@/config/taksonomi";
import type { TazelikSatiri } from "@/features/yatirimlar/tipler";
import type { Kurus } from "./para";

export type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
export { HESAP_TIPI_ADI, HESAP_TIPI_IKONU } from "@/config/taksonomi";
export type { TazelikSatiri } from "@/features/yatirimlar/tipler";

export interface Hesap {
  id: string;
  ad: string;
  tip: HesapTipi;
  grup: HesapGrubu;
  kurum: string;
  paraBirimi: string;
  bakiye: Kurus;
  fark: Kurus;
  seri: readonly number[];
  sonSnapshot: string;
  netDegereDahil: boolean;
}

const hamHesaplar: readonly Omit<Hesap, "grup">[] = [
  {
    id: "h-vadesiz",
    ad: "Garanti vadesiz",
    tip: "vadesiz",
    kurum: "Garanti BBVA",
    paraBirimi: "TRY",
    bakiye: 8742000n,
    fark: 1240000n,
    seri: [61200, 63400, 66800, 71000, 74300, 79800, 87420],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-vadeli",
    ad: "Vadeli mevduat",
    tip: "vadeli",
    kurum: "Garanti BBVA",
    paraBirimi: "TRY",
    bakiye: 45000000n,
    fark: 1875000n,
    seri: [390000, 398000, 407000, 416000, 428000, 441000, 450000],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-altin",
    ad: "Fiziksel altın",
    tip: "degerli_maden",
    kurum: "Kasa",
    paraBirimi: "XAU_GRAM",
    bakiye: 92400000n,
    fark: 6180000n,
    seri: [712000, 738000, 764000, 801000, 838000, 862000, 924000],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-usd",
    ad: "Dolar hesabı",
    tip: "doviz",
    kurum: "Garanti BBVA",
    paraBirimi: "USD",
    bakiye: 61800000n,
    fark: 2140000n,
    seri: [512000, 524000, 541000, 559000, 577000, 596000, 618000],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-fon",
    ad: "Yatırım fonu",
    tip: "yatirim_fonu",
    kurum: "İş Portföy",
    paraBirimi: "TRY",
    bakiye: 38650000n,
    fark: -1420000n,
    seri: [352000, 366000, 381000, 402000, 397000, 401000, 386500],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-hisse",
    ad: "Hisse portföyü",
    tip: "hisse",
    kurum: "İş Yatırım",
    paraBirimi: "TRY",
    bakiye: 41180000n,
    fark: 3260000n,
    seri: [318000, 331000, 349000, 362000, 379000, 388000, 411800],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-kart",
    ad: "Bonus kredi kartı",
    tip: "kredi_karti",
    kurum: "Garanti BBVA",
    paraBirimi: "TRY",
    bakiye: -4212000n,
    fark: -680000n,
    seri: [-28400, -31200, -29800, -33600, -35100, -34200, -42120],
    sonSnapshot: "2026-08-01",
    netDegereDahil: true,
  },
  {
    id: "h-nakit",
    ad: "Nakit",
    tip: "nakit",
    kurum: "Yastık altı",
    paraBirimi: "TRY",
    bakiye: 1250000n,
    fark: -350000n,
    seri: [18000, 16500, 15000, 14200, 13600, 16000, 12500],
    sonSnapshot: "2026-07-01",
    netDegereDahil: true,
  },
];

/** The group is derived from the type, as in the generated column. */
export const hesaplar: readonly Hesap[] = hamHesaplar.map((h) => ({
  ...h,
  grup: TIP_GRUBU[h.tip],
}));

export const netServet: Kurus = hesaplar
  .filter((h) => h.netDegereDahil)
  .reduce((t, h) => t + h.bakiye, 0n);

export const netServetFarki: Kurus = hesaplar
  .filter((h) => h.netDegereDahil)
  .reduce((t, h) => t + h.fark, 0n);

/** Ratios are derived from the data. */
export const netServetFarkOrani = Number(netServetFarki) / Number(netServet - netServetFarki);

export const netServetSerisi: readonly AlanNoktasi[] = [
  { etiket: "Eyl", deger: 198400000 },
  { etiket: "Eki", deger: 206100000 },
  { etiket: "Kas", deger: 211800000 },
  { etiket: "Ara", deger: 219500000 },
  { etiket: "Oca", deger: 224200000 },
  { etiket: "Şub", deger: 231900000 },
  { etiket: "Mar", deger: 238600000 },
  { etiket: "Nis", deger: 244100000 },
  { etiket: "May", deger: 251800000 },
  { etiket: "Haz", deger: 262400000 },
  { etiket: "Tem", deger: 272565000 },
  // The last point must equal `netServet`.
  { etiket: "Ağu", deger: 284810000 },
];

/** Asset allocation in kuruş. */
export const varlikDagilimi: readonly Dilim[] = [
  { ad: "Altın", deger: 92400000 },
  { ad: "Döviz", deger: 61800000 },
  { ad: "Vadeli", deger: 45000000 },
  { ad: "Hisse", deger: 41180000 },
  { ad: "Fon", deger: 38650000 },
  { ad: "Vadesiz", deger: 8742000 },
  { ad: "Nakit", deger: 1250000 },
];

/** Splits growth into real gain, currency effect and inflation. */
export const ayristirma = [
  { etiket: "Mar", gercek: 1900000, kur: 4200000, enflasyon: -3100000 },
  { etiket: "Nis", gercek: 2300000, kur: 3800000, enflasyon: -2900000 },
  { etiket: "May", gercek: 1400000, kur: 5100000, enflasyon: -3400000 },
  { etiket: "Haz", gercek: 2800000, kur: 4600000, enflasyon: -3000000 },
  { etiket: "Tem", gercek: 3100000, kur: 3200000, enflasyon: -2700000 },
  { etiket: "Ağu", gercek: 3145000, kur: 9100000, enflasyon: -3200000 },
];

export const ayristirmaSerileri = [
  { anahtar: "gercek", ad: "Gerçek birikim", renk: "var(--seri-green)" },
  { anahtar: "kur", ad: "Kur etkisi", renk: "var(--seri-cyan)" },
  { anahtar: "enflasyon", ad: "Enflasyon aşınması", renk: "var(--seri-orange)" },
];

export const reelGetiri = [
  { etiket: "Mar", nominal: 18.4, reel: 4.2 },
  { etiket: "Nis", nominal: 21.7, reel: 5.1 },
  { etiket: "May", nominal: 26.3, reel: 6.8 },
  { etiket: "Haz", nominal: 31.9, reel: 8.4 },
  { etiket: "Tem", nominal: 36.2, reel: 9.1 },
  { etiket: "Ağu", nominal: 43.5, reel: 11.6 },
];

/** Transaction categories with two levels. */
export interface Kategori {
  id: string;
  ad: string;
  tip: IslemTipi;
  ustGrup: string;
  sonKullanilan: number | null;
  /** Default of the "repeat every month" switch for this category. */
  tekrarlayanOnerilir?: boolean;
}

/** Dividends and interest are not income categories; they belong to a position. */
export const kategoriler: readonly Kategori[] = [
  // Expenses
  { id: "k-market", ad: "Market", tip: "gider", ustGrup: "Yaşam", sonKullanilan: 1 },
  { id: "k-ulasim", ad: "Ulaşım", tip: "gider", ustGrup: "Yaşam", sonKullanilan: 2 },
  { id: "k-yemek", ad: "Yeme içme", tip: "gider", ustGrup: "Yaşam", sonKullanilan: 3 },
  {
    id: "k-fatura",
    ad: "Fatura",
    tip: "gider",
    ustGrup: "Ev",
    sonKullanilan: 4,
    tekrarlayanOnerilir: true,
  },
  {
    id: "k-kira",
    ad: "Kira",
    tip: "gider",
    ustGrup: "Ev",
    sonKullanilan: 5,
    tekrarlayanOnerilir: true,
  },
  {
    id: "k-abonelik",
    ad: "Abonelik",
    tip: "gider",
    ustGrup: "Ev",
    sonKullanilan: null,
    tekrarlayanOnerilir: true,
  },
  { id: "k-saglik", ad: "Sağlık", tip: "gider", ustGrup: "Yaşam", sonKullanilan: null },
  { id: "k-giyim", ad: "Giyim", tip: "gider", ustGrup: "Yaşam", sonKullanilan: null },
  { id: "k-diger-gider", ad: "Diğer", tip: "gider", ustGrup: "Yaşam", sonKullanilan: null },
  // Income
  {
    id: "k-maas",
    ad: "Maaş",
    tip: "gelir",
    ustGrup: "Düzenli",
    sonKullanilan: 1,
    tekrarlayanOnerilir: true,
  },
  {
    id: "k-kira-geliri",
    ad: "Kira geliri",
    tip: "gelir",
    ustGrup: "Düzenli",
    sonKullanilan: 2,
    tekrarlayanOnerilir: true,
  },
  { id: "k-ek-is", ad: "Ek iş", tip: "gelir", ustGrup: "Düzensiz", sonKullanilan: 3 },
  { id: "k-prim", ad: "Prim & ikramiye", tip: "gelir", ustGrup: "Düzensiz", sonKullanilan: null },
  { id: "k-diger-gelir", ad: "Diğer", tip: "gelir", ustGrup: "Düzensiz", sonKullanilan: null },
];

/** Sample credit cards. */
export interface KrediKarti {
  id: string;
  ad: string;
  banka: string;
  limitKurus: Kurus;
  guncelBorc: Kurus;
  kesimGunu: number;
  sonOdemeGunu: number;
  sonKullanma: string;
}

export const krediKartlari: readonly KrediKarti[] = [
  {
    id: "kk-bonus",
    ad: "Bonus",
    banka: "garanti",
    limitKurus: 15000000n,
    guncelBorc: 4212000n,
    kesimGunu: 24,
    sonOdemeGunu: 3,
    sonKullanma: "2029-11-30",
  },
  {
    id: "kk-maximum",
    ad: "Maximum",
    banka: "isbank",
    limitKurus: 8000000n,
    guncelBorc: 1180000n,
    kesimGunu: 12,
    sonOdemeGunu: 22,
    sonKullanma: "2028-06-30",
  },
];

/** Cash accounts, derived from `hesaplar`. */
export const cuzdanlar: readonly Hesap[] = hesaplar.filter((h) => h.grup === "cuzdan");

export const tazelik: readonly TazelikSatiri[] = [
  {
    sinif: "BIST hisse",
    sonGuncelleme: "2026-08-07T19:30:00+03:00",
    durum: "taze",
    aciklama: "Kapanış fiyatı",
  },
  {
    sinif: "TEFAS fon",
    sonGuncelleme: "2026-08-06T08:07:00+03:00",
    durum: "taze",
    aciklama: "T−1 fiyatlama",
  },
  {
    sinif: "Gram altın",
    sonGuncelleme: "2026-08-07T19:30:00+03:00",
    durum: "bayat",
    aciklama: "Ons piyasası hafta sonu kapalı",
  },
  {
    sinif: "USD/TRY",
    sonGuncelleme: null,
    durum: "eksik",
    aciklama: "7 Ağu kuru çekilemedi — elle girebilirsin",
  },
  {
    sinif: "TÜFE",
    sonGuncelleme: "2026-08-03T10:00:00+03:00",
    durum: "taze",
    aciklama: "Temmuz verisi",
  },
];

export interface FiyatBoslugu {
  sembol: string;
  ad: string;
  baslangic: string;
  bitis: string;
  gunSayisi: number;
  sebep: string;
}

export const fiyatBosluklari: readonly FiyatBoslugu[] = [
  {
    sembol: "XAU",
    ad: "Gram altın",
    baslangic: "2024-03-01",
    bitis: "2024-11-30",
    gunSayisi: 275,
    sebep: "Tarihsel ons altın kaynağı yok — aylık nokta girmen yeterli",
  },
  {
    sembol: "USD",
    ad: "USD/TRY",
    baslangic: "2026-08-07",
    bitis: "2026-08-07",
    gunSayisi: 1,
    sebep: "TCMB EVDS o gün yanıt vermedi",
  },
];

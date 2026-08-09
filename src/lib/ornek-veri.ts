/**
 * ⚠️ TASARIM AŞAMASI VERİSİ — sentetik, gerçek finansal veri değil.
 *
 * Ekranlar Faz 1'de bu modülden besleniyor; Faz 2'de yerini `features/*` altındaki
 * Supabase sorguları alacak ve bu dosya silinecek. Şekiller şemayla bilerek aynı
 * tutuldu (`supabase/migrations/20260806090000_v0_sema.sql`), böylece geçişte
 * bileşen imzaları değişmiyor.
 *
 * Kurallar burada da geçerli:
 * - Tutarlar `bigint` kuruş (AGENTS §1)
 * - Tarihler ISO `YYYY-MM-DD` (site-haritasi §5)
 * - Eksik fiyat `null` — sıfır veya bugünün fiyatı YAZILMAZ (AGENTS §3)
 */

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Dilim } from "@/components/grafik/seri";
import { type HesapGrubu, type HesapTipi, type IslemTipi, TIP_GRUBU } from "@/config/taksonomi";
import type { Kurus } from "./para";

export type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
/*
 * Taksonomi buradan çıkarıldı: `src/config/taksonomi.ts` kalıcı, bu dosya ise
 * Faz 2'de silinecek. Mevcut çağıranlar kırılmasın diye yeniden ihraç ediliyor.
 */
export { HESAP_TIPI_ADI, HESAP_TIPI_IKONU } from "@/config/taksonomi";

export interface Hesap {
  id: string;
  ad: string;
  tip: HesapTipi;
  /** Tipten TÜRETİLİR — şemada da generated kolon, elle yazılmaz */
  grup: HesapGrubu;
  kurum: string;
  paraBirimi: string;
  /** TL karşılığı, kuruş */
  bakiye: Kurus;
  /** Son 30 günün değişimi, kuruş */
  fark: Kurus;
  /** Sparkline — kronolojik TL değerleri (kuruş değil; grafik ölçeği) */
  seri: readonly number[];
  /** Son bakiye snapshot'ının tarihi — "bunu güncellemiş miydim?" sorusunu öldürür */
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

/**
 * Grup elle yazılmaz, tipten türetilir — şemadaki generated kolonun aynısı.
 * İki liste elle senkron tutulsaydı "kredi kartı ama yatırım grubunda" gibi
 * imkânsız satırlar üretilebilirdi.
 */
export const hesaplar: readonly Hesap[] = hamHesaplar.map((h) => ({
  ...h,
  grup: TIP_GRUBU[h.tip],
}));

/** Net servet = net değere dahil hesapların toplamı. */
export const netServet: Kurus = hesaplar
  .filter((h) => h.netDegereDahil)
  .reduce((t, h) => t + h.bakiye, 0n);

export const netServetFarki: Kurus = hesaplar
  .filter((h) => h.netDegereDahil)
  .reduce((t, h) => t + h.fark, 0n);

/**
 * Oran veriden türetilir, elle yazılmaz: sabit bir yüzde tutarla uyuşmadığında
 * ekranda "+122.450 ₺ (+%12,3)" gibi kendi içinde çelişen bir delta çıkıyor.
 */
export const netServetFarkOrani = Number(netServetFarki) / Number(netServet - netServetFarki);

/** 12 aylık net servet serisi — kuruş. Line chart 0'dan BAŞLAMAZ (HIG Charts). */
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
  // Son nokta `netServet` toplamıyla birebir aynı olmak zorunda: grafiğin bittiği
  // yerle hero'daki rakam farklı olursa ekran kendi kendini yalanlar.
  { etiket: "Ağu", deger: 284810000 },
];

/**
 * Varlık dağılımı — donut. Değerler **kuruş**: `Donut` merkezdeki toplamı ve
 * satır tutarlarını `tl()` ile basıyor, TL beslendiğinde 2.890.220 ₺ yerine
 * 28.902,20 ₺ okunuyordu.
 *
 * Toplam net servetten büyük olması doğru: burada yalnızca **varlıklar** var,
 * kredi kartı borcu (−42.120 ₺) bir dilim değil. 2.890.220 − 42.120 = 2.848.100.
 */
export const varlikDagilimi: readonly Dilim[] = [
  { ad: "Altın", deger: 92400000 },
  { ad: "Döviz", deger: 61800000 },
  { ad: "Vadeli", deger: 45000000 },
  { ad: "Hisse", deger: 41180000 },
  { ad: "Fon", deger: 38650000 },
  { ad: "Vadesiz", deger: 8742000 },
  { ad: "Nakit", deger: 1250000 },
];

/**
 * Kur/enflasyon ayrıştırması — "bu artış gerçek mi, kur mu?"
 * `stackOffset="sign"` ile sıfır çizgisi anlamın kendisi: aşınma aşağı düşer.
 *
 * ⚠️ Değerler **kuruş**, yüzde değil: `YiginBar` ekseni ve ipucu `tl()` ile
 * biçimlendiriyor. Yüzde beslendiğinde eksen "0,2" gibi okunuyordu.
 * Ağustos'ta gerçek + kur toplamı `netServetFarki` ile birebir aynı; enflasyon
 * nominal toplamın parçası değil, onu aşındıran ayrı bir büyüklük.
 */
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

/** Reel getiri — nominal vs. TÜFE ile düzeltilmiş, yüzde. */
export const reelGetiri = [
  { etiket: "Mar", nominal: 18.4, reel: 4.2 },
  { etiket: "Nis", nominal: 21.7, reel: 5.1 },
  { etiket: "May", nominal: 26.3, reel: 6.8 },
  { etiket: "Haz", nominal: 31.9, reel: 8.4 },
  { etiket: "Tem", nominal: 36.2, reel: 9.1 },
  { etiket: "Ağu", nominal: 43.5, reel: 11.6 },
];

export interface Pozisyon {
  sembol: string;
  ad: string;
  sinif: "hisse" | "fon" | "altin" | "doviz";
  adet: number;
  birim: string;
  /** Ağırlıklı ortalama maliyet — birim başına, kuruş */
  ortMaliyet: Kurus;
  /** Son kapanış — birim başına, kuruş. `null` = fiyat çekilemedi (0 YAZMA) */
  sonFiyat: Kurus | null;
  /** Piyasa değeri, kuruş. Fiyat yoksa null */
  deger: Kurus | null;
  /** Realize olmamış K/Z, kuruş */
  kz: Kurus | null;
  kzOran: number | null;
  /** Fiyatın AİT OLDUĞU gün — ISO. Hafta sonu/tatil burada görünür */
  fiyatTarihi: string | null;
  /** Fiyat neden bayat/eksik — kullanıcıya gösterilecek sakin açıklama */
  not?: string;
}

export const pozisyonlar: readonly Pozisyon[] = [
  {
    sembol: "XAU",
    ad: "Gram altın",
    sinif: "altin",
    adet: 250,
    birim: "gram",
    ortMaliyet: 268400n,
    sonFiyat: 369600n,
    deger: 92400000n,
    kz: 25300000n,
    kzOran: 0.377,
    fiyatTarihi: "2026-08-07",
    not: "Cuma kapanışı — ons piyasası hafta sonu kapalı",
  },
  {
    sembol: "THYAO",
    ad: "Türk Hava Yolları",
    sinif: "hisse",
    adet: 1200,
    birim: "adet",
    ortMaliyet: 21450n,
    sonFiyat: 28900n,
    deger: 34680000n,
    kz: 8940000n,
    kzOran: 0.347,
    fiyatTarihi: "2026-08-07",
  },
  {
    sembol: "ASELS",
    ad: "Aselsan",
    sinif: "hisse",
    adet: 400,
    birim: "adet",
    ortMaliyet: 18200n,
    sonFiyat: 16250n,
    deger: 6500000n,
    kz: -780000n,
    kzOran: -0.107,
    fiyatTarihi: "2026-08-07",
  },
  {
    sembol: "TTE",
    ad: "İş Portföy Teknoloji Fonu",
    sinif: "fon",
    adet: 18500,
    birim: "pay",
    ortMaliyet: 1980n,
    sonFiyat: 2089n,
    deger: 38646500n,
    kz: 2016500n,
    kzOran: 0.055,
    fiyatTarihi: "2026-08-06",
    not: "6 Ağu fiyatı — fonlar günde bir kez, ertesi gün açıklanır",
  },
  {
    sembol: "USD",
    ad: "Amerikan doları",
    sinif: "doviz",
    adet: 14200,
    birim: "USD",
    ortMaliyet: 3640n,
    sonFiyat: null,
    deger: null,
    kz: null,
    kzOran: null,
    fiyatTarihi: null,
    not: "7 Ağu kuru çekilemedi",
  },
];

/**
 * İşlem kategorileri — iki seviye (üst grup → kategori), hazır TR seti.
 * `sonKullanilan` A7'nin çip sırasını belirliyor: liste açtırmak <5 sn hedefini
 * öldürüyor, en son kullanılan beş tanesi doğrudan çip olarak duruyor.
 */
export interface Kategori {
  id: string;
  ad: string;
  tip: IslemTipi;
  ustGrup: string;
  /** Küçük sayı = daha yakın zamanda kullanıldı; `null` = hiç kullanılmadı */
  sonKullanilan: number | null;
}

export const kategoriler: readonly Kategori[] = [
  // ── Gider ──
  { id: "k-market", ad: "Market", tip: "gider", ustGrup: "Yaşam", sonKullanilan: 1 },
  { id: "k-ulasim", ad: "Ulaşım", tip: "gider", ustGrup: "Yaşam", sonKullanilan: 2 },
  { id: "k-yemek", ad: "Yeme içme", tip: "gider", ustGrup: "Yaşam", sonKullanilan: 3 },
  { id: "k-fatura", ad: "Fatura", tip: "gider", ustGrup: "Ev", sonKullanilan: 4 },
  { id: "k-kira", ad: "Kira", tip: "gider", ustGrup: "Ev", sonKullanilan: 5 },
  { id: "k-saglik", ad: "Sağlık", tip: "gider", ustGrup: "Yaşam", sonKullanilan: null },
  { id: "k-abonelik", ad: "Abonelik", tip: "gider", ustGrup: "Ev", sonKullanilan: null },
  { id: "k-giyim", ad: "Giyim", tip: "gider", ustGrup: "Yaşam", sonKullanilan: null },
  // ── Gelir ──
  { id: "k-maas", ad: "Maaş", tip: "gelir", ustGrup: "Düzenli", sonKullanilan: 1 },
  { id: "k-kira-geliri", ad: "Kira geliri", tip: "gelir", ustGrup: "Düzenli", sonKullanilan: 2 },
  { id: "k-temettu", ad: "Temettü", tip: "gelir", ustGrup: "Yatırım", sonKullanilan: 3 },
  { id: "k-faiz", ad: "Faiz", tip: "gelir", ustGrup: "Yatırım", sonKullanilan: null },
  { id: "k-ek-is", ad: "Ek iş", tip: "gelir", ustGrup: "Düzensiz", sonKullanilan: null },
];

export interface TazelikSatiri {
  sinif: string;
  /** ISO tarih-saat; `null` = hiç çekilememiş */
  sonGuncelleme: string | null;
  durum: "taze" | "bayat" | "eksik";
  aciklama: string;
}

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

/** `/ayarlar/fiyatlar` — sistemin dolduramadığı geçmiş veri aralıkları. */
export interface FiyatBoslugu {
  sembol: string;
  ad: string;
  /** ISO — aralığın ilk ve son günü */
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

/*
 * Örnek kullanıcı listesi KALDIRILDI: /ayarlar/kullanicilar artık `profiller`
 * tablosundan okuyor (`features/kullanicilar/actions.ts`). Uydurma satırların
 * burada durması, gerçek listenin yanında ikinci bir "kullanıcılar" kaynağı
 * bırakırdı; biri değişip diğeri unutulduğunda hangisinin doğru olduğu
 * anlaşılmazdı.
 */

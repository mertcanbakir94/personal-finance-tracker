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
import type { TazelikSatiri } from "@/features/yatirimlar/tipler";
import type { Kurus } from "./para";

export type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
/*
 * Taksonomi buradan çıkarıldı: `src/config/taksonomi.ts` kalıcı, bu dosya ise
 * Faz 2'de silinecek. Mevcut çağıranlar kırılmasın diye yeniden ihraç ediliyor.
 */
export { HESAP_TIPI_ADI, HESAP_TIPI_IKONU } from "@/config/taksonomi";
export type { TazelikSatiri } from "@/features/yatirimlar/tipler";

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

/*
 * 🔴 POZİSYONLAR BURADAN TAŞINDI → `src/lib/portfoy-veri.ts` (10 Ağu 2026).
 *
 * `Pozisyon` ve `pozisyonlar` burada elle yazılıydı: `adet`, `ortMaliyet`,
 * `deger`, `kz` ve `kzOran` beş ayrı sabitti. Beşi de aynı üç girdinin (lotlar,
 * son fiyat, komisyon) sonucu; elle tutuldukları sürece biri değişip diğeri
 * unutulduğunda hangisinin doğru olduğu anlaşılmıyordu. Yeni dosyada **lot
 * defteri kaynak, pozisyon türev** — `grup` kolonundaki kararın aynısı.
 *
 * Buradan yeniden ihraç EDİLMEDİ: `portfoy-veri.ts` bu dosyadan `hesaplar`ı
 * okuyor, ters yönde bir ihraç iki modülü döngüye sokardı.
 */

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
  /**
   * "Her ay tekrarla" anahtarının varsayılanı. Kira, fatura, abonelik ve maaş
   * doğaları gereği aylık; kullanıcıya her seferinde aynı anahtarı açtırmak
   * gereksiz bir dokunuş. Market ya da yeme içmede kapalı gelir.
   */
  tekrarlayanOnerilir?: boolean;
}

/**
 * 🔴 GELİR TARAFINDA TEMETTÜ VE FAİZ YOK (kullanıcı kararı 2026-08-10).
 *
 * İkisi de bir **pozisyonun getirisi**: değeri zaten varlığın değerlemesinde
 * görünüyor. Gelir olarak da yazılsalardı aynı para iki kez sayılırdı — bir kez
 * akışta, bir kez varlıkta. Girilecekleri yer "Yatırım ekle" akışının hisse
 * detayındaki `temettu` işlem tipi (`config/yatirim-taksonomi.ts`).
 */
export const kategoriler: readonly Kategori[] = [
  // ── Gider ──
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
  // ── Gelir ──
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

/**
 * 🇹🇷 Kredi kartları — "Gider ekle" akışının ikinci ödeme kaynağı.
 *
 * Şemada `hesaplar` (tip `kredi_karti`) + `kredi_karti_detay` olarak duruyor;
 * burada tek tip hâlinde birleşik, çünkü arayüz ikisini hiç ayrı görmüyor.
 *
 * ⚠️ `sonKullanma` kartın üzerindeki AA/YY. Ayın **son günü** olarak saklanıyor:
 * "11/29" yazan kart 30 Kasım 2029 akşamına kadar geçerli. Ayın 1'i saklansaydı
 * kart bir ay erken ölmüş görünürdü.
 *
 * ⚠️ `asgariOran` alanı YOK — limitten türetiliyor (BDDK: <50.000 ₺ → %20,
 * ≥50.000 ₺ → %40). Sorulmayan bir şeyi saklamak ikinci bir doğruluk kaynağı
 * üretirdi.
 */
export interface KrediKarti {
  id: string;
  /** Kullanıcının verdiği ad — "Bonus", "Maximum iş kartı" */
  ad: string;
  /** `config/bankalar.ts` anahtarı */
  banka: string;
  /** Kart limiti, kuruş */
  limitKurus: Kurus;
  /** Dönem içi borç, kuruş — pozitif sayı, borç olduğu bağlamdan belli */
  guncelBorc: Kurus;
  /** Ekstre kesim günü, 1–31 */
  kesimGunu: number;
  /** Son ödeme günü, 1–31 — genelde kesim + 10 */
  sonOdemeGunu: number;
  /** Kartın son kullanma tarihi — ISO, ilgili ayın son günü */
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

/**
 * Cüzdan hesapları — gelirin gireceği ve nakit giderin düşeceği yer.
 *
 * `hesaplar`dan **türetiliyor**, elle yazılmıyor: iki liste elle senkron
 * tutulsaydı biri değişip diğeri unutulduğunda hangisinin doğru olduğu
 * anlaşılmazdı. `grup` kolonundaki kararın aynısı.
 */
export const cuzdanlar: readonly Hesap[] = hesaplar.filter((h) => h.grup === "cuzdan");

/* `TazelikSatiri` artık `features/yatirimlar/tipler.ts`te: aynı şekli hem bu
   örnek dizi hem de gerçek sorgu (`fiyatTazeligi`) üretiyor. Tip örnek verinin
   yanında kalsaydı sunucu sorgusu tasarım verisinden tip almak zorunda kalırdı;
   bağımlılık yanlış yöne akardı. */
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

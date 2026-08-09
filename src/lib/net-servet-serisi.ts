import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Kurus } from "@/lib/para";
import { netServet, netServetFarki } from "./ornek-veri";

/**
 * Net servet zaman serisi — dört PENCERE, tek temel seri.
 *
 * 🔴 Segmentler granülerlik değil **pencere** seçiyor (Apple Stocks'taki
 * 1G/1H/1A/1Y ile aynı mantık):
 *
 * | Segment  | Pencere      | Nokta   | X ekseni  |
 * |----------|--------------|---------|-----------|
 * | Günlük   | son 24 saat  | saatlik | 14:00     |
 * | Haftalık | son 7 gün    | günlük  | Pzt       |
 * | Aylık    | son 30 gün   | günlük  | 5 Tem     |
 * | Yıllık   | son 365 gün  | günlük  | Ağu       |
 *
 * 🔴 **Dalgalanma güne göre HASH'leniyor**, sıralı bir üreteçle değil. Sıralı
 * üreteçte değerin ne çıkacağı erişim sırasına bağlıydı ve bir imleç hatası
 * bütün seriyi bozmuştu. Hash'te `gun` ne zaman sorulursa sorulsun aynı sayı
 * dönüyor — o hata sınıfı tümden ortadan kalkıyor.
 *
 * 🔴 **`Date.now()` YOK.** Sabit bitişe bağlı; bugüne bağlansaydı sunucu ile
 * istemci farklı seri üretip hidrasyonu patlatabilirdi.
 *
 * ⚠️ Faz 1: sentetik. Faz 2'de anlık görüntü tablosundan gelecek; pencereleme
 * ve etiketleme mantığı aynen kullanılabilir.
 */

/** Serinin bittiği an. Örnek verinin snapshot dönemiyle aynı. */
const BITIS = new Date("2026-08-08T18:00:00+03:00");

const SAAT_MS = 3_600_000;
const GUN_MS = 24 * SAAT_MS;

/** Pencereler — segment etiketleri bunlardan türüyor. */
const GUNLUK_SAAT = 24;
const HAFTALIK_GUN = 7;
const AYLIK_GUN = 30;
const YILLIK_GUN = 365;

export type Periyot = "gunluk" | "haftalik" | "aylik" | "yillik";

export const PERIYOTLAR = [
  { deger: "gunluk" as const, etiket: "Günlük" },
  { deger: "haftalik" as const, etiket: "Haftalık" },
  { deger: "aylik" as const, etiket: "Aylık" },
  { deger: "yillik" as const, etiket: "Yıllık" },
];

const saatFmt = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});
const haftaGunuFmt = new Intl.DateTimeFormat("tr-TR", {
  weekday: "short",
  timeZone: "Europe/Istanbul",
});
const gunAyFmt = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Istanbul",
});
const ayFmt = new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "Europe/Istanbul" });

/**
 * Tamsayı karıştırıcı (murmur benzeri son karıştırma adımı).
 *
 * `Math.random()` KULLANILAMAZ: her çağrı farklı seri üretir, sunucu ve istemci
 * farklı grafik çizer, hidrasyon patlar. Bu fonksiyon aynı girdiye her zaman
 * aynı çıktıyı veriyor ve — sıralı bir üretecin aksine — çağrı SIRASINDAN
 * bağımsız. `Math.imul` 32 bitlik çarpımı taşmadan yapıyor.
 */
function karistir(n: number): number {
  let x = Math.imul(n ^ 0x9e37_79b9, 0x85eb_ca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2_ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4_294_967_296;
}

/** −1 ile +1 arasında, güne özgü ve değişmez sapma. */
const sapma = (n: number): number => karistir(n) * 2 - 1;

interface Capa {
  /** Bitişten kaç gün önce (0 = bitiş) */
  gun: number;
  deger: number;
}

/**
 * Aylık çapalar.
 *
 * 🔴 İki çapa örnek veriye ÇİVİLENMİŞ:
 * · gün 0  = `netServet` — grafiğin bittiği yer hero'daki rakamla aynı olmak
 *   zorunda, yoksa ekran kendi kendini yalanlar.
 * · gün 30 = `netServet − netServetFarki` — `netServetFarki` hesapların 30
 *   GÜNLÜK değişim toplamı, dolayısıyla **Aylık** pencerenin farkı ona birebir
 *   eşit çıkıyor. (Önce Günlük'e çivilenmişti; pencere 24 saate inince oraya
 *   ait olmadığı ortaya çıktı.)
 *
 * Gerisi yıllık ~%43 büyümeyle geriye üretiliyor — TL bazlı net servet
 * enflasyonla birlikte hızlı büyür.
 */
function capalar(): Capa[] {
  const liste: Capa[] = [
    { gun: 0, deger: Number(netServet) },
    { gun: AYLIK_GUN, deger: Number(netServet - netServetFarki) },
  ];

  const aylikOran = 1.43 ** (1 / 12);
  let deger = Number(netServet - netServetFarki);

  // 365 günlük pencereyi rahatça kapsasın diye 14 ay geriye
  for (let ay = 2; ay <= 14; ay++) {
    deger = (deger / aylikOran) * (1 + sapma(ay * 7919) * 0.012);
    liste.push({ gun: ay * AYLIK_GUN, deger });
  }

  return liste;
}

const CAPALAR = capalar();
const EN_ESKI = CAPALAR[CAPALAR.length - 1]?.gun ?? 0;

/**
 * Bir günün değeri — çapalar arasında doğrusal geçiş + çapalarda sıfırlanan
 * dalgalanma.
 *
 * Sapma `sin(π·t)` ile çarpılıyor: çapaların tam üstünde sıfır, aralarda en
 * yüksek. Böylece çivilenmiş iki değer bozulmuyor ama eğri cetvelle çizilmiş
 * gibi durmuyor.
 */
function gunlukDeger(gun: number): number {
  const sinirli = Math.min(Math.max(gun, 0), EN_ESKI);

  let i = 0;
  while (i < CAPALAR.length - 2 && (CAPALAR[i + 1]?.gun ?? 0) < sinirli) i++;

  const yeni = CAPALAR[i];
  const eski = CAPALAR[i + 1] ?? yeni;
  if (!yeni || !eski) return 0;

  const aralik = eski.gun - yeni.gun;
  const t = aralik === 0 ? 0 : (eski.gun - sinirli) / aralik;
  const taban = eski.deger + (yeni.deger - eski.deger) * t;

  return taban * (1 + sapma(sinirli) * 0.0035 * Math.sin(Math.PI * t));
}

/**
 * Bir saatin değeri — son 24 saat için gün 1 ile gün 0 arasında geçiş.
 *
 * Gün içi dalgalanma günlükten küçük (‰1,2): net servet gün içinde yalnızca
 * kur/altın/hisse hareketiyle oynar, para giriş çıkışı gün içinde nadirdir.
 * Uçlarda sıfırlanıyor ki günlük seriyle dikişsiz birleşsin.
 */
function saatlikDeger(saat: number): number {
  const t = saat / GUNLUK_SAAT;
  const taban = gunlukDeger(1) + (gunlukDeger(0) - gunlukDeger(1)) * (1 - t);
  return taban * (1 + sapma(saat * 104_729) * 0.0012 * Math.sin(Math.PI * t));
}

const tarihGun = (gun: number): Date => new Date(BITIS.getTime() - gun * GUN_MS);
const tarihSaat = (saat: number): Date => new Date(BITIS.getTime() - saat * SAAT_MS);

function gunlukNoktalar(): AlanNoktasi[] {
  return Array.from({ length: GUNLUK_SAAT + 1 }, (_, i) => {
    const saat = GUNLUK_SAAT - i;
    return { etiket: saatFmt.format(tarihSaat(saat)), deger: Math.round(saatlikDeger(saat)) };
  });
}

/** `uzunluk` günlük pencere; etiketi çağıran belirler. */
function gunPenceresi(uzunluk: number, etiketle: (d: Date) => string): AlanNoktasi[] {
  return Array.from({ length: uzunluk + 1 }, (_, i) => {
    const gun = uzunluk - i;
    return { etiket: etiketle(tarihGun(gun)), deger: Math.round(gunlukDeger(gun)) };
  });
}

export interface PeriyotVerisi {
  seri: readonly AlanNoktasi[];
  /** Pencerenin başından sonuna fark — kuruş */
  fark: Kurus;
  /** Aynı pencerenin oranı; veriden türetilir, elle yazılmaz */
  farkOrani: number;
  /** Hero'nun altındaki açıklama — grafikle aynı pencereyi anlatmak zorunda */
  aciklama: string;
  /**
   * X ekseninde en uzun etiketin karakter sayısı.
   *
   * Grafik, kaç etiketin sığacağını buradan kestiriyor: "Pzt" ile "5 Tem"
   * aynı yeri kaplamıyor, sabit bir etiket sayısı birinde seyrek diğerinde
   * üst üste binmiş çıkardı.
   */
  etiketUzunlugu: number;
}

/**
 * Farkı SERİDEN türetir.
 *
 * 🔴 Sabit bir fark yazmak, kullanıcı segmenti değiştirdiğinde hero'yu yalancı
 * yapardı: yıllık eğrinin üstünde 24 saatlik delta durur. Delta hangi pencere
 * gösteriliyorsa onu anlatmak zorunda.
 */
function periyot(seri: readonly AlanNoktasi[], aciklama: string): PeriyotVerisi {
  const ilk = seri[0]?.deger ?? 0;
  const son = seri[seri.length - 1]?.deger ?? 0;
  return {
    seri,
    fark: BigInt(Math.round(son - ilk)),
    farkOrani: ilk === 0 ? 0 : (son - ilk) / ilk,
    aciklama,
    etiketUzunlugu: seri.reduce((en, n) => Math.max(en, n.etiket.length), 0),
  };
}

export const netServetPeriyotlari: Record<Periyot, PeriyotVerisi> = {
  gunluk: periyot(gunlukNoktalar(), `Son ${GUNLUK_SAAT} saat`),
  haftalik: periyot(
    gunPenceresi(HAFTALIK_GUN, (d) => haftaGunuFmt.format(d)),
    `Son ${HAFTALIK_GUN} gün`,
  ),
  aylik: periyot(
    gunPenceresi(AYLIK_GUN, (d) => gunAyFmt.format(d)),
    `Son ${AYLIK_GUN} gün`,
  ),
  yillik: periyot(
    gunPenceresi(YILLIK_GUN, (d) => ayFmt.format(d)),
    `Son ${YILLIK_GUN} gün`,
  ),
};

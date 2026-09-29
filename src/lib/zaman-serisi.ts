/**
 * Sentetik zaman serisi motoru — Faz 1'in bütün eksenli grafikleri buradan
 * besleniyor (`net-servet-serisi.ts`, `portfoy-serisi.ts`).
 *
 * Motor `net-servet-serisi.ts` içinde doğdu; portföy değeri ve pozisyon fiyat
 * geçmişi aynı üç kurala ihtiyaç duyunca ortak katmana çıkarıldı. Kurallar
 * pazarlık dışı — üçü de gerçek hata sınıflarını kapatıyor:
 *
 * 🔴 **`Math.random()` YOK.** Her çağrı farklı seri üretir; sunucu ve istemci
 * farklı grafik çizer, hidrasyon patlar. Dalgalanma günün kendisinden
 * HASH'leniyor: `gun` ne zaman sorulursa sorulsun aynı sayı dönüyor. Sıralı bir
 * üreteçte değer erişim SIRASINA bağlıydı ve bir imleç hatası bütün seriyi
 * bozmuştu — hash'te o sınıf hata tümden ortadan kalkıyor.
 *
 * 🔴 **`Date.now()` YOK.** Seri sabit bir bitişe bağlı. Bugüne bağlansaydı
 * sunucu ile istemci gün sınırında farklı seri üretebilirdi.
 *
 * 🔴 **Çapalar gerçek veriye ÇİVİLENİR.** Grafiğin bittiği yer hero'daki rakamla
 * birebir aynı olmak zorunda; yoksa ekran kendi kendini yalanlar.
 *
 * ⚠️ Faz 1: sentetik. Faz 2'de anlık görüntü ve fiyat tablolarından gelecek;
 * pencereleme, etiketleme ve fark hesabı aynen kullanılabilir.
 */

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Kurus } from "./para";

/** Serilerin bittiği an. Örnek verinin snapshot dönemiyle aynı. */
export const BITIS = new Date("2026-08-08T18:00:00+03:00");

export const SAAT_MS = 3_600_000;
export const GUN_MS = 24 * SAAT_MS;

export const saatFmt = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});
export const haftaGunuFmt = new Intl.DateTimeFormat("tr-TR", {
  weekday: "short",
  timeZone: "Europe/Istanbul",
});
export const gunAyFmt = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Istanbul",
});
export const ayFmt = new Intl.DateTimeFormat("tr-TR", {
  month: "short",
  timeZone: "Europe/Istanbul",
});

/**
 * Tamsayı karıştırıcı (murmur benzeri son karıştırma adımı).
 * `Math.imul` 32 bitlik çarpımı taşmadan yapıyor.
 */
export function karistir(n: number): number {
  let x = Math.imul(n ^ 0x9e37_79b9, 0x85eb_ca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2_ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4_294_967_296;
}

/** −1 ile +1 arasında, girdiye özgü ve değişmez sapma. */
export const sapma = (n: number): number => karistir(n) * 2 - 1;

/** Bitişten `gun` gün önceki çivilenmiş değer. Liste gün'e göre ARTAN sıralı. */
export interface Capa {
  /** Bitişten kaç gün önce (0 = bitiş) */
  gun: number;
  deger: number;
}

/**
 * Bir günün değeri — çapalar arasında doğrusal geçiş + çapalarda sıfırlanan
 * dalgalanma.
 *
 * Sapma `sin(π·t)` ile çarpılıyor: çapaların tam üstünde sıfır, aralarda en
 * yüksek. Böylece çivilenmiş değerler bozulmuyor ama eğri cetvelle çizilmiş
 * gibi durmuyor. En eski çapadan öncesi düz uzatılır (carry-forward): olmayan
 * bir geçmişi uydurmaktansa bilinen en eski noktayı taşımak doğru.
 *
 * `dalga` genliği çağırana ait: net servet ‰3,5 oynar, tek bir hisse fiyatı çok
 * daha fazla. Tek bir sabit ikisine de yanlış gelirdi.
 *
 * `tohum` dalgalanmayı seriye özgü kılıyor. Onsuz aynı gün tüm serilerde aynı
 * sapmayı alır ve yan yana duran dört fiyat grafiği birbirinin kopyası gibi
 * kıvrılırdı. Tohum HASH GİRDİSİNE karışıyor, gün değerine değil: güne
 * eklenseydi eğri zamanda kayar ve lot gününde artık lot fiyatı okunmazdı.
 */
export function capaliDeger(
  capalar: readonly Capa[],
  gun: number,
  dalga: number,
  tohum = 0,
): number {
  const enEski = capalar[capalar.length - 1]?.gun ?? 0;
  const sinirli = Math.min(Math.max(gun, 0), enEski);

  let i = 0;
  while (i < capalar.length - 2 && (capalar[i + 1]?.gun ?? 0) < sinirli) i++;

  const yeni = capalar[i];
  const eski = capalar[i + 1] ?? yeni;
  if (!yeni || !eski) return 0;

  const aralik = eski.gun - yeni.gun;
  const t = aralik === 0 ? 0 : (eski.gun - sinirli) / aralik;
  const taban = eski.deger + (yeni.deger - eski.deger) * t;

  return taban * (1 + sapma(sinirli + tohum) * dalga * Math.sin(Math.PI * t));
}

export const tarihGun = (gun: number): Date => new Date(BITIS.getTime() - gun * GUN_MS);
export const tarihSaat = (saat: number): Date => new Date(BITIS.getTime() - saat * SAAT_MS);

/**
 * ISO `YYYY-MM-DD` tarihinin bitişe uzaklığı, gün.
 *
 * Çapa listeleri bu fonksiyonla kuruluyor: lot tarihleri veride ISO metin
 * olarak duruyor, seri motoru ise "bitişten kaç gün önce" ile çalışıyor.
 * Yuvarlama şart — `BITIS` gün ortası bir an, ham bölme küsuratlı çıkar.
 */
export function gunFarki(iso: string): number {
  return Math.round((BITIS.getTime() - new Date(iso).getTime()) / GUN_MS);
}

/** `uzunluk` günlük pencere; değeri ve etiketi çağıran belirler. */
export function gunPenceresi(
  uzunluk: number,
  deger: (gun: number) => number,
  etiketle: (d: Date) => string,
): AlanNoktasi[] {
  return Array.from({ length: uzunluk + 1 }, (_, i) => {
    const gun = uzunluk - i;
    return { etiket: etiketle(tarihGun(gun)), deger: Math.round(deger(gun)) };
  });
}

export interface PeriyotVerisi {
  seri: readonly AlanNoktasi[];
  /** Pencerenin başından sonuna fark — kuruş */
  fark: Kurus;
  /**
   * Aynı pencerenin oranı; veriden türetilir, elle yazılmaz.
   *
   * 🔴 Başlangıç ≤ 0 ise `undefined`. Eksiden sıfıra dönen seri
   * "+54.066 (−%100)", sıfırdan başlayan "%0,0" yazıyordu — ikisi de yanlış
   * bir oran. Oran yoksa ekran yalnızca tutarı gösteriyor (`Metrik`).
   */
  farkOrani: number | undefined;
  /** Rakamın altındaki açıklama — grafikle aynı pencereyi anlatmak zorunda */
  aciklama: string;
  /**
   * X ekseninde en uzun etiketin karakter sayısı.
   *
   * Grafik, kaç etiketin sığacağını buradan kestiriyor: "Pzt" ile "5 Tem" aynı
   * yeri kaplamıyor, sabit bir etiket sayısı birinde seyrek diğerinde üst üste
   * binmiş çıkardı.
   */
  etiketUzunlugu: number;
}

/**
 * Farkı SERİDEN türetir.
 *
 * 🔴 Sabit bir fark yazmak, kullanıcı segmenti değiştirdiğinde başlığı yalancı
 * yapardı: yıllık eğrinin üstünde 24 saatlik delta durur. Delta hangi pencere
 * gösteriliyorsa onu anlatmak zorunda.
 */
export function periyot(seri: readonly AlanNoktasi[], aciklama: string): PeriyotVerisi {
  const ilk = seri[0]?.deger ?? 0;
  const son = seri[seri.length - 1]?.deger ?? 0;
  return {
    seri,
    fark: BigInt(Math.round(son - ilk)),
    farkOrani: ilk > 0 ? (son - ilk) / ilk : undefined,
    aciklama,
    etiketUzunlugu: seri.reduce((en, n) => Math.max(en, n.etiket.length), 0),
  };
}

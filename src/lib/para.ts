/**
 * Para aritmetiği — tüm tutarlar `bigint` KURUŞ olarak tutulur.
 *
 * Neden: float ile para hesabı yapılmaz (0.1 + 0.2 !== 0.3).
 * Neden kütüphane değil: bigint yerleşik, 0 KB, 0 bağımlılık.
 *
 * 123456n = 1.234,56 ₺
 */

export type Kurus = bigint;

/** "1.234,56" | "1234.56" | 1234.56 → 123456n */
export function kurusaCevir(deger: string | number): Kurus {
  if (typeof deger === "number") {
    if (!Number.isFinite(deger)) throw new Error(`Geçersiz tutar: ${deger}`);
    return BigInt(Math.round(deger * 100));
  }
  // Türkçe format: nokta binlik, virgül ondalık
  const temiz = deger.trim().replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number.parseFloat(temiz);
  if (!Number.isFinite(n)) throw new Error(`Geçersiz tutar: ${deger}`);
  return BigInt(Math.round(n * 100));
}

/** 123456n → 1234.56 — SADECE gösterim ve grafik için */
export function kurustanSayiya(k: Kurus): number {
  return Number(k) / 100;
}

export const topla = (...k: Kurus[]): Kurus => k.reduce((a, b) => a + b, 0n);
export const cikar = (a: Kurus, b: Kurus): Kurus => a - b;

/**
 * Kuruşu bir orana böler (ör. kur çevrimi, ağırlıklı ortalama maliyet).
 * Yarıyı yukarı yuvarlar (round-half-up).
 */
export function carp(k: Kurus, oran: number): Kurus {
  if (!Number.isFinite(oran)) throw new Error(`Geçersiz oran: ${oran}`);
  // Oranı 1e9 hassasiyetle tamsayıya çevirip bigint ile çarp — float sızmasın
  const OLCEK = 1_000_000_000n;
  const oranBig = BigInt(Math.round(oran * 1e9));
  const carpim = k * oranBig;
  const bolum = carpim / OLCEK;
  const kalan = carpim % OLCEK;
  // round-half-up (negatifte de mutlak değere göre)
  const yuvarla = kalan * 2n >= OLCEK ? 1n : kalan * 2n <= -OLCEK ? -1n : 0n;
  return bolum + yuvarla;
}

/**
 * Bir tutarı N parçaya böler; kuruş artığını ilk parçalara dağıtır.
 * Taksit bölüştürmede ŞART: 1000,00 ₺ / 3 → 333,34 + 333,33 + 333,33
 * (Naif bölme 1 kuruş kaybettirir ve toplam tutmaz.)
 */
export function bolustur(toplam: Kurus, adet: number): Kurus[] {
  if (adet < 1 || !Number.isInteger(adet)) throw new Error(`Geçersiz adet: ${adet}`);
  const n = BigInt(adet);
  const taban = toplam / n;
  const artik = toplam - taban * n;
  const isaret = artik >= 0n ? 1n : -1n;
  const mutlakArtik = artik < 0n ? -artik : artik;
  return Array.from({ length: adet }, (_, i) =>
    BigInt(i) < mutlakArtik ? taban + isaret : taban,
  );
}

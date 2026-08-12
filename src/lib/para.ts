/**
 * Para aritmetiği — tüm tutarlar `bigint` KURUŞ olarak tutulur.
 *
 * Neden: float ile para hesabı yapılmaz (0.1 + 0.2 !== 0.3).
 * Neden kütüphane değil: bigint yerleşik, 0 KB, 0 bağımlılık.
 *
 * 123456n = 1.234,56 ₺
 */

export type Kurus = bigint;

/**
 * BİRİM FİYAT — kuruş DEĞİL, **mikro-lira** (1e-6 ₺). `3_871234n` = 3,871234 ₺.
 *
 * 🔴 NEDEN AYRI BİR BİRİM
 *
 * TEFAS fon pay değerleri 6 ondalık taşıyor. Kuruşa yuvarlanınca hata birim
 * başına değil, ADET ÇARPANIYLA büyüyor. 12 Ağu 2026'da ölçüldü — AFA fonu:
 *
 *   gerçek   +347,16 ₺  (+%9,88)
 *   uygulama +360,00 ₺  (+%10,26)   ← 0,38 puanlık sapma
 *
 * Toplamlar (maliyet, piyasa değeri, K/Z) kuruşta kalıyor: 11.000 ₺'lik bir
 * portföyde 1 kuruş gürültü değil. Sapmayı üreten şey ÇARPILAN sayıydı.
 *
 * 🔴 NEDEN 1e-6, 1e-8 DEĞİL. Sütunlar `numeric(20,8)`; 7. ve 8. ondalık ne
 * TEFAS'tan ne İş Yatırım'dan geliyor. 1e-6 iki kaynağı da kayıpsız taşıyor ve
 * sayılar `Number` aralığında rahat kalıyor.
 */
export type BirimFiyat = bigint;

/** Bir liradaki mikro-lira adedi. */
export const FIYAT_OLCEK = 1_000_000n;

/** Miktar sütunu `numeric(20,8)`; adet de aynı hassasiyetle ölçekleniyor. */
const ADET_OLCEK = 100_000_000n;

/** TL cinsinden `numeric` (DB) → mikro-lira. "3.871234" | 3.871234 → 3_871234n */
export function fiyatCevir(deger: string | number | null | undefined): BirimFiyat {
  if (deger === null || deger === undefined) return 0n;
  const n = typeof deger === "number" ? deger : Number.parseFloat(deger);
  if (!Number.isFinite(n)) throw new Error(`Geçersiz fiyat: ${deger}`);
  return BigInt(Math.round(n * 1e6));
}

/** Mikro-lira → TL metni, DB'ye `numeric` olarak yazmak için. 3_871234n → "3.871234" */
export function fiyatMetni(f: BirimFiyat): string {
  const eksi = f < 0n;
  const mutlak = eksi ? -f : f;
  const tam = mutlak / FIYAT_OLCEK;
  const kesir = (mutlak % FIYAT_OLCEK).toString().padStart(6, "0");
  return `${eksi ? "-" : ""}${tam}.${kesir}`;
}

/**
 * `toplam kuruş ÷ adet` → birim başına MİKRO-LİRA.
 *
 * `fiyatToplami`nin tersi: ağırlıklı ortalama maliyeti kuruşa yuvarlamak, tam
 * da bu birimin çözdüğü sorunu geri getirirdi (13.500 paylık bir fonda birim
 * maliyetteki 1 kuruş, toplamda 135 ₺).
 */
export function birimMaliyet(toplam: Kurus, adet: number): BirimFiyat {
  if (adet <= 0 || !Number.isFinite(adet)) return 0n;
  const adetOlcekli = BigInt(Math.round(adet * Number(ADET_OLCEK)));
  if (adetOlcekli === 0n) return 0n;
  /* kuruş(1e-2 ₺) → mikro-lira(1e-6 ₺) = ×1e4; adet ölçeği de sadeleşiyor. */
  const pay = toplam * 10_000n * ADET_OLCEK;
  const bolum = pay / adetOlcekli;
  const kalan = pay % adetOlcekli;
  const yuvarla = kalan * 2n >= adetOlcekli ? 1n : kalan * 2n <= -adetOlcekli ? -1n : 0n;
  return bolum + yuvarla;
}

/**
 * `fiyat × adet` → KURUŞ. Tek yuvarlama burada, yarı yukarı.
 *
 * 🔴 Ara sonuç bigint kalıyor: `Number(fiyat) * adet` yazsaydım float, tam da
 * bu birimin çözdüğü sorunu geri getirirdi.
 */
export function fiyatToplami(fiyat: BirimFiyat, adet: number): Kurus {
  if (!Number.isFinite(adet)) throw new Error(`Geçersiz adet: ${adet}`);
  const adetOlcekli = BigInt(Math.round(adet * Number(ADET_OLCEK)));
  /* mikro-lira(1e-6) × adet(1e-8) = 1e-14 ₺ · kuruş = 1e-2 ₺ ⇒ bölen 1e12 */
  const BOLEN = 1_000_000_000_000n;
  const carpim = fiyat * adetOlcekli;
  const bolum = carpim / BOLEN;
  const kalan = carpim % BOLEN;
  const yuvarla = kalan * 2n >= BOLEN ? 1n : kalan * 2n <= -BOLEN ? -1n : 0n;
  return bolum + yuvarla;
}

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
  return Array.from({ length: adet }, (_, i) => (BigInt(i) < mutlakArtik ? taban + isaret : taban));
}

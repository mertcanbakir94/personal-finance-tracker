/** Money arithmetic. All amounts are `bigint` in kuruş, because floating point is not exact. */

export type Kurus = bigint;

/**
 * Unit price in micro-lira (1e-6 TL): `3_871234n` = 3.871234 TL. Fund prices have 6 decimals,
 * which kuruş cannot hold.
 */
export type BirimFiyat = bigint;

/** Micro-lira per lira. */
export const FIYAT_OLCEK = 1_000_000n;

const ADET_OLCEK = 100_000_000n;

/** TL as `numeric` → micro-lira: "3.871234" | 3.871234 → 3_871234n */
export function fiyatCevir(deger: string | number | null | undefined): BirimFiyat {
  if (deger === null || deger === undefined) return 0n;
  const n = typeof deger === "number" ? deger : Number.parseFloat(deger);
  if (!Number.isFinite(n)) throw new Error(`Geçersiz fiyat: ${deger}`);
  return BigInt(Math.round(n * 1e6));
}

export function fiyatMetni(f: BirimFiyat): string {
  const eksi = f < 0n;
  const mutlak = eksi ? -f : f;
  const tam = mutlak / FIYAT_OLCEK;
  const kesir = (mutlak % FIYAT_OLCEK).toString().padStart(6, "0");
  return `${eksi ? "-" : ""}${tam}.${kesir}`;
}

/** Total in kuruş ÷ quantity → micro-lira per unit. */
export function birimMaliyet(toplam: Kurus, adet: number): BirimFiyat {
  if (adet <= 0 || !Number.isFinite(adet)) return 0n;
  const adetOlcekli = BigInt(Math.round(adet * Number(ADET_OLCEK)));
  if (adetOlcekli === 0n) return 0n;
  const pay = toplam * 10_000n * ADET_OLCEK;
  const bolum = pay / adetOlcekli;
  const kalan = pay % adetOlcekli;
  const yuvarla = kalan * 2n >= adetOlcekli ? 1n : kalan * 2n <= -adetOlcekli ? -1n : 0n;
  return bolum + yuvarla;
}

/** Price × quantity → kuruş, rounded once, half up. */
export function fiyatToplami(fiyat: BirimFiyat, adet: number): Kurus {
  if (!Number.isFinite(adet)) throw new Error(`Geçersiz adet: ${adet}`);
  const adetOlcekli = BigInt(Math.round(adet * Number(ADET_OLCEK)));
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
  const temiz = deger.trim().replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number.parseFloat(temiz);
  if (!Number.isFinite(n)) throw new Error(`Geçersiz tutar: ${deger}`);
  return BigInt(Math.round(n * 100));
}

export function kurustanSayiya(k: Kurus): number {
  return Number(k) / 100;
}

export const topla = (...k: Kurus[]): Kurus => k.reduce((a, b) => a + b, 0n);
export const cikar = (a: Kurus, b: Kurus): Kurus => a - b;

/** Divides an amount by a ratio, rounding half up. */
export function carp(k: Kurus, oran: number): Kurus {
  if (!Number.isFinite(oran)) throw new Error(`Geçersiz oran: ${oran}`);
  const OLCEK = 1_000_000_000n;
  const oranBig = BigInt(Math.round(oran * 1e9));
  const carpim = k * oranBig;
  const bolum = carpim / OLCEK;
  const kalan = carpim % OLCEK;
  const yuvarla = kalan * 2n >= OLCEK ? 1n : kalan * 2n <= -OLCEK ? -1n : 0n;
  return bolum + yuvarla;
}

/**
 * Splits an amount into N parts and gives the remainder to the first ones: 1000.00 / 3 → 333.34
 * + 333.33 + 333.33.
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

const ADET_BASAMAK = 8;

function ondalikOlcekle(metin: string): bigint | null {
  const m = /^([+-])?(\d*)(?:\.(\d*))?$/.exec(metin);
  if (!m) return null;
  const tam = m[2] ?? "";
  const kesir = m[3] ?? "";
  if (tam === "" && kesir === "") return null;
  const ilkSekiz = kesir.padEnd(ADET_BASAMAK, "0").slice(0, ADET_BASAMAK);
  const yuvarla = (kesir[ADET_BASAMAK] ?? "0") >= "5" ? 1n : 0n;
  const mutlak = BigInt(tam === "" ? "0" : tam) * ADET_OLCEK + BigInt(ilkSekiz) + yuvarla;
  return m[1] === "-" ? -mutlak : mutlak;
}

/** Quantity from the database (`numeric(20,8)`) → bigint scaled by 1e8. */
export function adetOlcekle(deger: number | string | null | undefined): bigint {
  if (deger === null || deger === undefined) return 0n;
  if (typeof deger === "number" && !Number.isFinite(deger)) {
    throw new Error(`Geçersiz adet: ${deger}`);
  }
  const metin = typeof deger === "number" ? deger.toFixed(ADET_BASAMAK) : deger.trim();
  const olcekli = ondalikOlcekle(metin);
  if (olcekli !== null) return olcekli;
  const sayi = Number(metin);
  if (!Number.isFinite(sayi)) throw new Error(`Geçersiz adet: ${deger}`);
  return ondalikOlcekle(sayi.toFixed(ADET_BASAMAK)) ?? 0n;
}

/** Scaled quantity → `number`, for display. */
export function olcekliAdetSayiya(olcekli: bigint): number {
  return Number(olcekli) / Number(ADET_OLCEK);
}

export function olcekliFiyatToplami(fiyat: BirimFiyat, olcekliAdet: bigint): Kurus {
  const BOLEN = 1_000_000_000_000n;
  const carpim = fiyat * olcekliAdet;
  const bolum = carpim / BOLEN;
  const kalan = carpim % BOLEN;
  const yuvarla = kalan * 2n >= BOLEN ? 1n : kalan * 2n <= -BOLEN ? -1n : 0n;
  return bolum + yuvarla;
}

/** `toplam × pay ÷ payda` in kuruş, rounded half up. */
export function oranla(toplam: Kurus, pay: bigint, payda: bigint): Kurus {
  if (payda <= 0n) throw new Error(`Geçersiz payda: ${payda}`);
  const carpim = toplam * pay;
  const bolum = carpim / payda;
  const kalan = carpim % payda;
  const yuvarla = kalan * 2n >= payda ? 1n : kalan * 2n <= -payda ? -1n : 0n;
  return bolum + yuvarla;
}

/** Quantity typed by the user → bigint scaled by 1e8. Invalid input returns `null`. */
export function adetMetniniCoz(metin: string): bigint | null {
  const temiz = metin.replace(/\s/g, "");
  if (temiz === "") return null;

  if (temiz.includes(",")) {
    const [tam = "", kesir = "", ...fazla] = temiz.split(",");
    if (fazla.length > 0 || !/^(\d{1,3}(\.\d{3})*|\d*)$/.test(tam) || !/^\d*$/.test(kesir)) {
      return null;
    }
    return ondalikOlcekle(`${tam.replaceAll(".", "")}.${kesir}`);
  }
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(temiz)) return ondalikOlcekle(temiz.replaceAll(".", ""));
  if (!/^\d*\.?\d*$/.test(temiz)) return null;
  return ondalikOlcekle(temiz);
}

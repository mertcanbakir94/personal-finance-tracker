import type { DegerNoktasi, FiyatNoktasi } from "@/lib/deger-serisi";
import { type BirimFiyat, type Kurus, olcekliFiyatToplami, oranla } from "@/lib/para";
import { gunEkle } from "@/lib/takvim";

/**
 * Investment ledger: pure functions that derive quantity, cost and value from
 * `yatirim_islemleri`.
 */

export interface SiraliHareket {
  id: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  olusturma?: string;
  olcekli: bigint;
}

/** Ledger order: date, entries before exits on the same day, entry order, id. */
export function hareketSirasi(a: SiraliHareket, b: SiraliHareket): number {
  if (a.tarih !== b.tarih) return a.tarih < b.tarih ? -1 : 1;
  const yonA = a.olcekli < 0n ? 1 : 0;
  const yonB = b.olcekli < 0n ? 1 : 0;
  if (yonA !== yonB) return yonA - yonB;
  const oa = a.olusturma ?? "";
  const ob = b.olusturma ?? "";
  if (oa !== ob) return oa < ob ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export interface DefterSatiri extends SiraliHareket {
  tip: string;
  nakit: Kurus;
  birimFiyat: BirimFiyat;
}

export interface DefterSonucu {
  olcekliAdet: bigint;
  maliyet: Kurus;
  ortMaliyet: BirimFiyat;
  temettu: Kurus;
  realize: Kurus;
}

/**
 * Internal cost precision: one millionth of a kuruş, so rounding does not add up over many
 * sales.
 */
const MALIYET_OLCEK = 1_000_000n;

const kurusaIndir = (olcekli: bigint): Kurus => oranla(olcekli, 1n, MALIYET_OLCEK);

/** Weighted average cost ledger, not FIFO. */
export function defteriIsle(satirlar: readonly DefterSatiri[]): DefterSonucu {
  let adet = 0n;
  let maliyet = 0n;
  let temettu = 0n;
  let realize = 0n;

  for (const s of [...satirlar].sort(hareketSirasi)) {
    if (s.tip === "temettu") {
      temettu += s.nakit;
      continue;
    }
    if (s.olcekli > 0n) {
      adet += s.olcekli;
      maliyet += olcekliFiyatToplami(s.birimFiyat, s.olcekli) * MALIYET_OLCEK;
      continue;
    }
    if (s.olcekli === 0n || adet <= 0n) continue;

    const istenen = -s.olcekli;
    const satilan = istenen < adet ? istenen : adet;
    const dusen = oranla(maliyet, satilan, adet);
    realize += oranla(s.nakit, satilan, istenen) * MALIYET_OLCEK - dusen;
    maliyet -= dusen;
    adet -= satilan;
  }

  return {
    olcekliAdet: adet,
    maliyet: kurusaIndir(maliyet),
    ortMaliyet: adet > 0n ? oranla(maliyet, 1_000_000n, adet) : 0n,
    temettu,
    realize: kurusaIndir(realize),
  };
}

/** First row at which the held quantity becomes negative; `eksik` is the missing amount. */
export function ilkEksiBakiye(
  hareketler: readonly SiraliHareket[],
): { tarih: string; eksik: bigint } | null {
  let bakiye = 0n;
  for (const h of [...hareketler].sort(hareketSirasi)) {
    bakiye += h.olcekli;
    if (bakiye < 0n) return { tarih: h.tarih, eksik: -bakiye };
  }
  return null;
}

export interface SeriHareketi {
  sembol: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  olcekli: bigint;
  nakit: Kurus;
}

interface SembolDurumu {
  hareketler: readonly SeriHareketi[];
  fiyatlar: readonly FiyatNoktasi[];
  h: number;
  f: number;
  adet: bigint;
  katki: Kurus;
  fiyat: BirimFiyat | undefined;
}

/**
 * Daily portfolio value, `Σ quantity(day) × as-of price(day)`, and the net contribution of the
 * same day.
 */
export function degerSerisiTuret(
  hareketler: readonly SeriHareketi[],
  fiyatlar: ReadonlyMap<string, readonly FiyatNoktasi[]>,
  baslangic: string,
  bitis: string,
): DegerNoktasi[] {
  const gruplar = new Map<string, SeriHareketi[]>();
  for (const h of hareketler) gruplar.set(h.sembol, [...(gruplar.get(h.sembol) ?? []), h]);

  const durumlar: SembolDurumu[] = [...gruplar].map(([sembol, liste]) => ({
    hareketler: [...liste].sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0)),
    fiyatlar: fiyatlar.get(sembol) ?? [],
    h: 0,
    f: 0,
    adet: 0n,
    katki: 0n,
    fiyat: undefined,
  }));

  let ilk: string | undefined;
  for (const d of durumlar) {
    const t = d.fiyatlar[0]?.tarih;
    if (t !== undefined && (ilk === undefined || t < ilk)) ilk = t;
  }
  if (ilk === undefined) return [];
  if (ilk < baslangic) ilk = baslangic;

  const noktalar: DegerNoktasi[] = [];
  for (let gun = ilk; gun <= bitis; gun = gunEkle(gun, 1)) {
    let toplam = 0n;
    let toplamKatki = 0n;
    let fiyatliAcik = false;
    let fiyatsizAcik = false;
    let gecmisVar = false;

    for (const d of durumlar) {
      for (let h = d.hareketler[d.h]; h !== undefined && h.tarih <= gun; h = d.hareketler[d.h]) {
        d.adet += h.olcekli;
        d.katki -= h.nakit;
        d.h += 1;
      }
      for (let f = d.fiyatlar[d.f]; f !== undefined && f.tarih <= gun; f = d.fiyatlar[d.f]) {
        d.fiyat = f.fiyat;
        d.f += 1;
      }

      if (d.h === 0) continue;
      gecmisVar = true;

      if (d.adet <= 0n) {
        toplamKatki += d.katki;
        continue;
      }
      if (d.fiyat === undefined) {
        fiyatsizAcik = true;
        continue;
      }
      fiyatliAcik = true;
      toplam += olcekliFiyatToplami(d.fiyat, d.adet);
      toplamKatki += d.katki;
    }

    if (fiyatliAcik || (gecmisVar && !fiyatsizAcik)) {
      noktalar.push({ tarih: gun, kurus: toplam, katki: toplamKatki });
    }
  }
  return noktalar;
}

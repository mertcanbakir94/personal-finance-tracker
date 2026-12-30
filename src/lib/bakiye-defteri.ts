import type { Kurus } from "./para";
import { gunEkle } from "./takvim";

/** Balance ledger: the single set of rules for the `bakiye_snapshotlari` series. */

export interface BakiyeNoktasi {
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  kurus: Kurus;
}

export const islemEtkisi = (tip: "gelir" | "gider", tutar: Kurus): Kurus =>
  tip === "gelir" ? tutar : -tutar;

/** Balance on a given day: the last point up to that day, or the opening balance. */
export function bakiyeAsOf(noktalar: readonly BakiyeNoktasi[], acilis: Kurus, gun: string): Kurus {
  let sonuc = acilis;
  for (const n of noktalar) {
    if (n.tarih > gun) break;
    sonuc = n.kurus;
  }
  return sonuc;
}

/**
 * Points to write when a transaction of `etki` is dated `tarih`. Later points shift by the same
 * amount.
 */
export function hareketiIsle(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  tarih: string,
  etki: Kurus,
): BakiyeNoktasi[] {
  const gunun = { tarih, kurus: bakiyeAsOf(noktalar, acilis, tarih) + etki };
  if (etki === 0n) return [gunun];

  return [
    gunun,
    ...noktalar
      .filter((n) => n.tarih > tarih)
      .map((n) => ({ tarih: n.tarih, kurus: n.kurus + etki })),
  ];
}

/** Sets the balance of a day to `deger` and shifts the later points by the same difference. */
export const bakiyeyiSabitle = (
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  tarih: string,
  deger: Kurus,
): BakiyeNoktasi[] =>
  hareketiIsle(noktalar, acilis, tarih, deger - bakiyeAsOf(noktalar, acilis, tarih));

export const DEGISIM_PENCERESI_GUN = 30;

/**
 * Change over the last `gunSayisi` days: today's balance minus the balance at the start of the
 * window.
 */
export function donemFarki(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  bugun: string,
  gunSayisi = DEGISIM_PENCERESI_GUN,
): Kurus {
  const guncel = noktalar.at(-1)?.kurus ?? acilis;
  return guncel - bakiyeAsOf(noktalar, acilis, gunEkle(bugun, -gunSayisi));
}

/** Sparkline values in kuruş for the last `adet` points. */
export function sonNoktalar(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  adet: number,
): Kurus[] {
  const degerler = noktalar.map((n) => n.kurus);
  const tum = degerler[0] === acilis ? degerler : [acilis, ...degerler];
  return tum.slice(-adet);
}

/** Expands sparse points to one point per day. */
export function gunlukNoktalar(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  bas: string,
  bitis: string,
): BakiyeNoktasi[] {
  const sonuc: BakiyeNoktasi[] = [];
  let i = 0;
  let deger = acilis;
  for (let gun = bas; gun <= bitis; gun = gunEkle(gun, 1)) {
    for (let n = noktalar[i]; n !== undefined && n.tarih <= gun; n = noktalar[i]) {
      deger = n.kurus;
      i += 1;
    }
    sonuc.push({ tarih: gun, kurus: deger });
  }
  return sonuc;
}

/** Whether this declared balance is the opening balance of an account that has none yet. */
export function ilkBeyanMi(
  noktalar: readonly BakiyeNoktasi[],
  acilis: Kurus,
  acilisTarihi: string,
  bugun: string,
  islemVar: boolean,
): boolean {
  if (islemVar) return false;
  if (!noktalar.every((n) => n.tarih === acilisTarihi && n.kurus === acilis)) return false;
  return acilis === 0n || bugun === acilisTarihi;
}

/** Points to write for the first declared balance. */
export function acilisBeyani(
  noktalar: readonly BakiyeNoktasi[],
  bugun: string,
  beyan: Kurus,
): BakiyeNoktasi[] {
  const tarihler = new Set([...noktalar.map((n) => n.tarih), bugun]);
  return [...tarihler].sort().map((tarih) => ({ tarih, kurus: beyan }));
}

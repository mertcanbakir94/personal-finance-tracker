/**
 * Synthetic time series engine for the sample data. Deterministic, so the server and the client
 * render the same values.
 */

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Kurus } from "./para";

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

/** Integer hash. */
export function karistir(n: number): number {
  let x = Math.imul(n ^ 0x9e37_79b9, 0x85eb_ca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2_ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4_294_967_296;
}

export const sapma = (n: number): number => karistir(n) * 2 - 1;

export interface Capa {
  gun: number;
  deger: number;
}

/** Value of one day: linear between the anchors, plus a deviation that is zero at the anchors. */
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

/** Days between an ISO date and the end date. */
export function gunFarki(iso: string): number {
  return Math.round((BITIS.getTime() - new Date(iso).getTime()) / GUN_MS);
}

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
  fark: Kurus;
  /** Change of the window as a ratio; `undefined` when the start is not positive. */
  farkOrani: number | undefined;
  aciklama: string;
  /** Length of the longest X axis label, used to estimate how many labels fit. */
  etiketUzunlugu: number;
}

/** Derives the change from the series. */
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

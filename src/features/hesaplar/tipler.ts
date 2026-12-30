import { bankaAdi } from "@/config/bankalar";
import type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
import type { IslemKaydi } from "@/features/islemler/tipler";
import type { Hesap } from "@/lib/ornek-veri";

/**
 * Shared account types and rules. Separate from `actions.ts`, where every export becomes a
 * remote endpoint.
 */

/** Account as sent to the UI: the row plus a summary of its balance history. */
export interface HesapKaydi {
  id: string;
  ad: string;
  tip: HesapTipi;
  grup: HesapGrubu;
  kurumAnahtari: string | null;
  paraBirimi: string;
  bakiyeKurus: string;
  /** Change over the last 30 days in kuruş. */
  farkKurus: string;
  acilisKurus: string;
  sonSnapshot: string;
  netDegereDahil: boolean;
  seri: readonly number[];
}

/** Data for `/hesap/[id]`; the points are in chronological order. */
export interface HesapDetayi {
  kayit: HesapKaydi;
  noktalar: readonly { tarih: string; kurus: string }[];
  islemler: readonly IslemKaydi[];
  islemSayisi: number;
}

/** Converts the DTO to the UI type. Pure and safe on the client. */
export function kayittanHesap(kayit: HesapKaydi): Hesap {
  return {
    id: kayit.id,
    ad: kayit.ad,
    tip: kayit.tip,
    grup: kayit.grup,
    kurum: kayit.kurumAnahtari === null ? "—" : bankaAdi(kayit.kurumAnahtari),
    paraBirimi: kayit.paraBirimi,
    bakiye: BigInt(kayit.bakiyeKurus),
    fark: BigInt(kayit.farkKurus),
    seri: kayit.seri,
    sonSnapshot: kayit.sonSnapshot,
    netDegereDahil: kayit.netDegereDahil,
  };
}

/** Fields of the add account flow. */
export interface HesapGirdisi {
  kurumAnahtari: string;
  ad: string;
  nakitKurus: string;
  not: string;
}

export interface KartGirdisi {
  kurumAnahtari: string;
  ad: string;
  limitKurus: string;
  /** 1-31 */
  kesimGunu: number;
  /** 1-31 */
  sonOdemeGunu: number;
  /** Card expiry as `YYYY-MM`; can be empty. */
  sonKullanma: string;
  not: string;
}

/** New balance of one account. Untouched accounts are not included. */
export interface BakiyeGirdisi {
  hesapId: string;
  /**
   * New balance in kuruş, as an unsigned string. For debt accounts this is the current debt; the
   * server applies the sign.
   */
  kurusMetni: string;
}

export interface EylemSonucu {
  hata?: string;
}

export const EN_UZUN_AD = 60;

export const EN_UZUN_NOT = 280;

const ASGARI_ORAN_ESIGI = 5_000_000n;

/** Minimum payment ratio, derived from the card limit (20% below 50,000 TL, otherwise 40%). */
export const asgariOran = (limitKurus: bigint): number =>
  limitKurus < ASGARI_ORAN_ESIGI ? 0.2 : 0.4;

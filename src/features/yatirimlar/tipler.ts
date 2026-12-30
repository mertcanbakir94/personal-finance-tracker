/**
 * Investment write contract. Separate from `actions.ts`, where every export becomes a remote
 * endpoint.
 */

export type YatirimSinifi = "bist_hisse" | "tefas_fon";

/** Transactions offered by the form. Corporate actions have their own flow. */
export type YatirimIslemi = "alis" | "satis" | "temettu";

export interface YatirimGirdisi {
  hesapId: string;
  sembol: string;
  sinif: YatirimSinifi;
  islem: YatirimIslemi;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /** Quantity as text; can be fractional. */
  miktarMetni: string;
  /** Unit price for buys and sells, total received for dividends. In kuruş, digits only. */
  /**
   * Micro-lira (1e-6 TL), not kuruş. Unit price for buys and sells, total received for
   * dividends.
   */
  mikroMetni: string;
  notMetni?: string;
}

export interface EylemSonucu {
  hata?: string;
}

export interface YatirimHesabi {
  id: string;
  ad: string;
  tip: string;
}

/** Suggested name for a new investment account. */
export const VARSAYILAN_HESAP_ADI: Record<YatirimSinifi, string> = {
  bist_hisse: "Hisse hesabım",
  tefas_fon: "Fon hesabım",
};

export const EN_UZUN_NOT = 280;

/** Upper limit for the quantity, which keeps products within the safe range. */
export const EN_FAZLA_MIKTAR = 1_000_000_000;

export const MIKTAR_ONDALIK = 8;

/** Data freshness of one asset class. */
export interface TazelikSatiri {
  sinif: string;
  sonGuncelleme: string | null;
  durum: "taze" | "bayat" | "eksik";
  aciklama: string;
}

/** Age in days after which a price is stale. Four days cover a weekend. */
export const BAYAT_GUN = 4;

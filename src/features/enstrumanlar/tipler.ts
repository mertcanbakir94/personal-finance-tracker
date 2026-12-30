/** Catalogue search types shared by the client and the server. */

export type KatalogSinifi = "bist_hisse" | "tefas_fon";

export interface KatalogSonucu {
  sembol: string;
  ad: string;
  /** 'hisse' | 'YAT' | 'EMK' | 'BYF' | 'GYF' */
  tur: string;
}

export const SONUC_SINIRI = 8;

export const ADAY_SINIRI = 40;

const SINIFLAR: readonly string[] = ["bist_hisse", "tefas_fon"];

/** Validates the `sinif` parameter from the query string. */
export function katalogSinifiMi(deger: unknown): deger is KatalogSinifi {
  return typeof deger === "string" && SINIFLAR.includes(deger);
}

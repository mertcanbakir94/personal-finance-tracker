/**
 * Shared types and rules for user management. Separate from `actions.ts`, where every export
 * becomes a remote endpoint.
 */

export interface YonetilenKullanici {
  id: string;
  kullaniciAdi: string;
  ad: string | null;
  rol: "admin" | "kullanici";
  aktif: boolean;
  sonGiris: string | null;
  benMiyim: boolean;
}

export interface EylemSonucu {
  hata?: string;
}

export interface SifreSonucu extends EylemSonucu {
  sifre?: string;
}

/** Username rule. Must match the check constraint on `profiller.kullanici_adi`. */
export const KULLANICI_ADI_DESENI = /^[a-z0-9_]{3,32}$/;

export const EN_AZ_SIFRE = 12;

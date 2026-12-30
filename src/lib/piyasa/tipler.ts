/** Types and derived values of the market board. */

export type PiyasaBicimi = "try" | "usd" | "endeks";

export interface PiyasaKalemi {
  anahtar: string;
  sembol: string;
  ad: string;
  bicim: PiyasaBicimi;
  /** `null` means the price is not available. Never write 0. */
  deger: number | null;
  /** Daily change as a ratio; `null` when the source has none, which differs from 0. */
  degisimOrani: number | null;
  fiyatZamani: string | null;
  /** Price source, shown to the user. */
  kaynak: string;
  not?: string;
  /** Tone of the note, set by the adapter. */
  notTonu?: "bilgi" | "uyari" | "hata";
}

export interface PiyasaSonucu {
  kalemler: readonly PiyasaKalemi[];
  alindi: string;
}

/** Freshness of the board: the time of its oldest quote. */
export function panoTazeligi(kalemler: readonly PiyasaKalemi[]): string | null {
  const zamanlar = kalemler.map((k) => k.fiyatZamani).filter((z): z is string => z !== null);
  if (zamanlar.length === 0) return null;
  return zamanlar.reduce((enEski, z) => (new Date(z) < new Date(enEski) ? z : enEski));
}

import type { IslemTipi } from "@/config/taksonomi";

/** Input and result types for transactions. `user_id` always comes from the session. */

export type OdemeYontemi = "nakit" | "kredi_karti";

export interface IslemGirdisi {
  tip: IslemTipi;
  kategoriId: string;
  hesapId: string;
  /** Amount in kuruş as a string, because `bigint` cannot cross the Server Action boundary. */
  kurusMetni: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  odemeYontemi?: OdemeYontemi;
  /** Repeat day: `"1"` to `"31"` or `SON_GUN`. Omitted when the transaction does not repeat. */
  tekrarGunu?: string;
  not?: string;
}

/** Action result. */
export interface IslemSonucu {
  hata?: string;
}

/** Row of the transaction list on the account page. */
export interface IslemKaydi {
  id: string;
  tip: IslemTipi;
  kategoriId: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  tutarKurus: string;
  odemeYontemi: OdemeYontemi | null;
  tekrarGunu: string | null;
  not: string | null;
}

export const EN_UZUN_NOT = 280;

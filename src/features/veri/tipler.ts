/** Types for the reset and the export, shared with the client. */

/** Row counts shown in the confirmation alert. */
export interface SifirlamaOzeti {
  hesap: number;
  /** Income and expense rows (`islemler`). */
  islem: number;
  bakiyeKaydi: number;
  yatirimIslemi: number;
}

export const sifirlanacakSatir = (ozet: SifirlamaOzeti): number =>
  ozet.hesap + ozet.islem + ozet.bakiyeKaydi + ozet.yatirimIslemi;

/** Exported tables; each one is a separate CSV file. */
export const DISA_TABLOLAR = [
  "islemler",
  "bakiye_snapshotlari",
  "hesaplar",
  "yatirim_islemleri",
  "kredi_karti_detay",
] as const;

export type DisaTablo = (typeof DISA_TABLOLAR)[number];

export const DISA_TABLO_BILGISI: Record<DisaTablo, { etiket: string; dosya: string }> = {
  islemler: { etiket: "İşlemler", dosya: "islemler" },
  bakiye_snapshotlari: { etiket: "Bakiye geçmişi", dosya: "bakiye-gecmisi" },
  hesaplar: { etiket: "Hesaplar", dosya: "hesaplar" },
  yatirim_islemleri: { etiket: "Yatırım işlemleri", dosya: "yatirim-islemleri" },
  kredi_karti_detay: { etiket: "Kredi kartları", dosya: "kredi-kartlari" },
};

export const disaTabloMu = (deger: string | null): deger is DisaTablo =>
  (DISA_TABLOLAR as readonly string[]).includes(deger ?? "");

/** Action result. */
export interface SifirlamaSonucu {
  hata?: string;
}

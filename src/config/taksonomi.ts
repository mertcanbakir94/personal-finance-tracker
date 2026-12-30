import type { IkonAdi } from "@/components/ikon";
import type { Surum } from "./navigasyon";

/**
 * Classification of accounts and transactions. Must match the `hesap_grubu` and `hesap_tipi`
 * enums in the schema.
 */

export type HesapGrubu = "cuzdan" | "yatirim" | "gider";

export type HesapTipi =
  | "vadesiz"
  | "nakit"
  | "vadeli"
  | "doviz"
  | "degerli_maden"
  | "yatirim_fonu"
  | "hisse"
  | "varlik"
  // Expenses
  | "kredi_karti"
  | "kmh"
  | "kredi";

export const GRUP_TIPLERI: Record<HesapGrubu, readonly HesapTipi[]> = {
  cuzdan: ["vadesiz", "nakit"],
  yatirim: ["degerli_maden", "doviz", "hisse", "yatirim_fonu", "vadeli", "varlik"],
  gider: ["kredi_karti", "kmh", "kredi"],
};

export const TIP_GRUBU = Object.fromEntries(
  (Object.entries(GRUP_TIPLERI) as [HesapGrubu, readonly HesapTipi[]][]).flatMap(([grup, tipler]) =>
    tipler.map((tip) => [tip, grup] as const),
  ),
) as Record<HesapTipi, HesapGrubu>;

export const HESAP_TIPI_ADI: Record<HesapTipi, string> = {
  vadesiz: "Vadesiz",
  nakit: "Nakit",
  vadeli: "Vadeli mevduat",
  doviz: "Döviz",
  degerli_maden: "Değerli maden",
  yatirim_fonu: "Yatırım fonu",
  hisse: "Hisse",
  varlik: "Varlık",
  kredi_karti: "Kredi kartı",
  kmh: "KMH",
  kredi: "Kredi",
};

export const HESAP_TIPI_IKONU: Record<HesapTipi, IkonAdi> = {
  vadesiz: "bank",
  nakit: "wallet",
  vadeli: "piggy-bank",
  doviz: "coins",
  degerli_maden: "gem",
  yatirim_fonu: "chart-line-up",
  hisse: "chart-histogram",
  varlik: "home",
  kredi_karti: "credit-card",
  kmh: "credit-card",
  kredi: "bank",
};

export const GRUP_ADI: Record<HesapGrubu, string> = {
  cuzdan: "Cüzdan",
  yatirim: "Yatırım",
  gider: "Gider",
};

export type IslemTipi = "gelir" | "gider";

export type EkleBolumu = "hareket" | "hesap";

export type EkleAnahtari = "gelir" | "gider" | "yatirim" | "nakit" | "hesap" | "kredi_karti";

export interface EkleKategorisi {
  anahtar: EkleAnahtari;
  etiket: string;
  aciklama: string;
  ikon: IkonAdi;
  tile: string;
  bolum: EkleBolumu;
  gelir: Surum;
}

export const EKLE_BOLUM_ADI: Record<EkleBolumu, string> = {
  hareket: "Para hareketi",
  hesap: "Varlık ve hesap",
};

export const EKLE_KATEGORILERI: readonly EkleKategorisi[] = [
  {
    anahtar: "gelir",
    etiket: "Gelir",
    aciklama: "Maaş, kira geliri, ek iş",
    ikon: "arrow-trend-up",
    tile: "var(--green-metin)",
    bolum: "hareket",
    gelir: 0,
  },
  {
    anahtar: "gider",
    etiket: "Gider",
    aciklama: "Nakit ya da kredi kartıyla harcama",
    ikon: "arrow-trend-down",
    tile: "var(--red-metin)",
    bolum: "hareket",
    gelir: 0,
  },
  {
    anahtar: "yatirim",
    etiket: "Yatırım",
    aciklama: "Döviz, altın, hisse, fon, vadeli mevduat",
    ikon: "chart-line-up",
    tile: "var(--indigo)",
    bolum: "hesap",
    gelir: 0,
  },
  {
    anahtar: "nakit",
    etiket: "Nakit",
    aciklama: "Bir hesaptaki güncel ₺ tutarını gir",
    ikon: "wallet",
    tile: "var(--green-metin)",
    bolum: "hesap",
    gelir: 0,
  },
  {
    anahtar: "hesap",
    etiket: "Hesaplar",
    aciklama: "Banka hesabı tanımla — yalnızca ₺",
    ikon: "bank",
    tile: "var(--blue-aksiyon)",
    bolum: "hesap",
    gelir: 0,
  },
  {
    anahtar: "kredi_karti",
    etiket: "Kredi kartı",
    aciklama: "Banka, limit, kesim günü",
    ikon: "credit-card",
    tile: "var(--orange)",
    bolum: "hesap",
    gelir: 0,
  },
];
